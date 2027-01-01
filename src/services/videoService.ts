import { getApiKey } from '../lib/apiKeys';
import { supabase } from '../lib/supabase';

// In dev, Vite proxies /api/heygen/* to the real HeyGen API (see vite.config.ts).
// In a production build, that proxy is gone — fall back to direct URLs.
// HeyGen's API supports browser CORS for the endpoints we use.
const HEYGEN_BASE = import.meta.env.DEV ? "/api/heygen" : "https://api.heygen.com";
const VIDEO_AGENTS_URL = `${HEYGEN_BASE}/v3/video-agents`;
const VIDEOS_URL = `${HEYGEN_BASE}/v3/videos`;
const VIDEO_BUCKET = 'campaign-videos';

// HeyGen can accept a job before it assigns a video id (video_id is null until
// rendering starts). For those jobs we hand back the session id with this
// prefix, so callers can store one string and checkVideoStatus knows which
// address to ask.
const SESSION_PREFIX = 'session:';

// Our "cancel" is a soft cancel: we stop polling and mark the campaign as
// cancelled locally. The video generation continues server-side and the
// credit is consumed. The Dashboard says so in its confirm dialog. (v3 does
// have POST /v3/video-agents/{session_id}/stop, which we don't use: HeyGen
// doesn't document whether it stops the render or saves the credit.)

export type HeyGenStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'unknown';

export interface VideoStatusResult {
    status: HeyGenStatus;
    videoUrl?: string;
    error?: string;
}

interface StartVideoOptions {
    prompt: string;
}

/**
 * Kicks off a HeyGen video generation. Returns a job id immediately
 * (typically within a few seconds) — does NOT wait for the video to render.
 * The job id is HeyGen's video_id, or a prefixed session id if HeyGen hasn't
 * assigned a video yet. Treat it as opaque and pass it to checkVideoStatus.
 *
 * The caller is responsible for persisting the job id (e.g. to Supabase)
 * so the generation can be polled / resumed across sessions, tabs, devices.
 */
export async function startVideo({ prompt }: StartVideoOptions): Promise<string> {
    const apiKey = getApiKey('HEYGEN_API_KEY');
    if (!apiKey) {
        throw new Error("No HeyGen key is set — add one on the Settings page to generate the avatar video.");
    }

    const response = await fetch(VIDEO_AGENTS_URL, {
        method: 'POST',
        headers: {
            'X-Api-Key': apiKey,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt }),
    });

    if (!response.ok) {
        throw new Error(`HeyGen API Error: ${await describeHttpError(response)}`);
    }

    const data = await response.json();
    const { video_id: videoId, session_id: sessionId } = data?.data ?? {};

    if (videoId) return videoId;
    if (sessionId) return `${SESSION_PREFIX}${sessionId}`;
    throw new Error("HeyGen did not return a video or session id");
}

/**
 * One-shot status check. Safe to call from anywhere — the Dashboard polls
 * this on resume, the Generating page polls it during initial creation,
 * the manual "Check now" button calls it on demand.
 *
 * Network/HTTP errors throw. Non-200 responses surface a status of 'unknown'
 * with the raw error so the caller can decide whether to keep polling.
 */
export async function checkVideoStatus(jobId: string): Promise<VideoStatusResult> {
    const apiKey = getApiKey('HEYGEN_API_KEY');
    if (!apiKey) {
        throw new Error("No HeyGen key is set — add one on the Settings page to generate the avatar video.");
    }

    const headers = { 'X-Api-Key': apiKey };
    let videoId = jobId;

    if (jobId.startsWith(SESSION_PREFIX)) {
        const sessionId = jobId.slice(SESSION_PREFIX.length);
        const response = await fetch(`${VIDEO_AGENTS_URL}/${encodeURIComponent(sessionId)}`, { headers });
        if (!response.ok) {
            return { status: 'unknown', error: `HTTP ${await describeHttpError(response)}` };
        }

        const session = (await response.json())?.data;
        // Check the session before its video: a session that stopped may still
        // name a video that will never render.
        if (session?.status === 'failed') {
            return { status: 'failed', error: session.error?.message };
        }
        if (session?.status === 'waiting_for_input') {
            return { status: 'failed', error: 'The video agent stopped to ask a question, which MiCA cannot answer.' };
        }
        if (!session?.video_id) return { status: 'processing' };
        videoId = session.video_id;
    }

    const response = await fetch(`${VIDEOS_URL}/${encodeURIComponent(videoId)}`, { headers });

    if (!response.ok) {
        return { status: 'unknown', error: `HTTP ${await describeHttpError(response)}` };
    }

    const body = await response.json();
    const raw = body?.data?.status as string | undefined;
    const status = normalizeStatus(raw);

    if (status === 'completed') {
        return { status, videoUrl: body?.data?.video_url };
    }
    if (status === 'failed') {
        return { status, error: body?.data?.failure_message || undefined };
    }
    return { status };
}

/** "401 Unauthorized — <HeyGen's message>", or the raw body if it isn't their JSON. */
async function describeHttpError(response: Response): Promise<string> {
    const text = await response.text().catch(() => '');
    let detail = text;
    try {
        detail = JSON.parse(text)?.error?.message || text;
    } catch { /* not JSON, keep the raw text */ }
    return `${response.status} ${response.statusText}${detail ? ` — ${detail.slice(0, 200)}` : ''}`;
}

// Intentionally no `cancelVideo` exported — see the soft-cancel note above.
// Callers should mark the campaign cancelled in their own database; the Cancel
// flow lives in Dashboard.tsx for that reason.

/**
 * Downloads a HeyGen video URL and uploads it to Supabase Storage so the URL
 * never expires. Returns the new public URL. If anything fails (network, CORS,
 * Supabase down, bucket misconfigured), returns the original HeyGen URL — the
 * video still works short-term, just with HeyGen's TTL.
 */
export async function persistVideoToStorage(
    heygenUrl: string,
    campaignId: string,
): Promise<string> {
    try {
        // HeyGen URLs allow public GET; this should be a normal CORS-permitted fetch.
        const response = await fetch(heygenUrl);
        if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
        const blob = await response.blob();

        const timestamp = Date.now();
        const fileName = `${campaignId}/${timestamp}.mp4`;

        const { error: uploadError } = await supabase.storage
            .from(VIDEO_BUCKET)
            .upload(fileName, blob, {
                contentType: blob.type || 'video/mp4',
                cacheControl: '31536000', // 1 year — videos are immutable
                upsert: false,
            });
        if (uploadError) throw new Error(`Storage upload failed: ${uploadError.message}`);

        const { data } = supabase.storage.from(VIDEO_BUCKET).getPublicUrl(fileName);
        return data.publicUrl;
    } catch (err) {
        console.warn('[videoService] persistVideoToStorage failed, using HeyGen URL directly:', err);
        return heygenUrl;
    }
}

function normalizeStatus(raw: string | undefined): HeyGenStatus {
    switch (raw) {
        case 'pending':
        case 'processing':
        case 'completed':
        case 'failed':
            return raw;
        case 'cancelled':
        case 'canceled':
            return 'cancelled';
        default:
            return 'unknown';
    }
}

/**
 * Convenience: fire-and-poll. Kicks off generation, polls every 5s, returns
 * the final video URL. NOT recommended for new code — the in-memory polling
 * is lost when the tab closes. Use startVideo + checkVideoStatus instead and
 * persist the video_id. Kept here only for backwards compatibility with any
 * call site that expects the old all-in-one signature.
 */
export async function generateVideo({ prompt }: StartVideoOptions): Promise<string> {
    const videoId = await startVideo({ prompt });
    while (true) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        const result = await checkVideoStatus(videoId);
        if (result.status === 'completed') return result.videoUrl || '';
        if (result.status === 'failed') throw new Error(`Video generation failed: ${result.error}`);
        if (result.status === 'cancelled') throw new Error('Video generation cancelled');
    }
}
