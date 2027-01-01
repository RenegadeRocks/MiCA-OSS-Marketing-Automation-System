import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkVideoStatus, startVideo } from './videoService';

vi.mock('../lib/supabase', () => ({ supabase: {} }));

// Response shapes follow HeyGen's v3 reference:
// https://developers.heygen.com/docs/reference/create-video-agent-session
// https://developers.heygen.com/docs/reference/get-video-agent-session
// https://developers.heygen.com/docs/reference/get-video
const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Stubs HeyGen: each "METHOD /path" answers with its response, anything else is a 404. */
function stubHeyGen(routes: Record<string, () => Response>) {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
        const path = url.slice(url.indexOf('/v'));
        const route = routes[`${init?.method ?? 'GET'} ${path}`];
        return route ? route() : json({ error: { code: 'not_found', message: 'Not found.' } }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

beforeEach(() => localStorage.setItem('mica_api_HEYGEN_API_KEY', 'test-key'));

afterEach(() => {
    localStorage.clear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('startVideo', () => {
    it('sends the prompt and key to the v3 video agent', async () => {
        const fetchMock = stubHeyGen({
            'POST /v3/video-agents': () =>
                json({ data: { session_id: 'sess_1', status: 'generating', video_id: 'vid_1', created_at: 1 } }),
        });

        expect(await startVideo({ prompt: 'A 60-second vertical video' })).toBe('vid_1');

        const init = fetchMock.mock.calls[0][1]!;
        expect(init.headers).toMatchObject({ 'X-Api-Key': 'test-key' });
        expect(JSON.parse(init.body as string)).toEqual({ prompt: 'A 60-second vertical video' });
    });

    it('returns an id that can be followed when HeyGen has not assigned a video yet', async () => {
        stubHeyGen({
            'POST /v3/video-agents': () =>
                json({ data: { session_id: 'sess_1', status: 'thinking', video_id: null, created_at: 1 } }),
            'GET /v3/video-agents/sess_1': () =>
                json({ data: { session_id: 'sess_1', status: 'generating', video_id: 'vid_1', created_at: 1 } }),
            'GET /v3/videos/vid_1': () =>
                json({ data: { id: 'vid_1', status: 'completed', video_url: 'https://files.heygen.ai/v.mp4' } }),
        });

        const jobId = await startVideo({ prompt: 'x' });

        expect(await checkVideoStatus(jobId)).toEqual({
            status: 'completed',
            videoUrl: 'https://files.heygen.ai/v.mp4',
        });
    });

    it("shows HeyGen's own message when the request is refused", async () => {
        stubHeyGen({
            'POST /v3/video-agents': () =>
                json({ error: { code: 'unauthorized', message: 'Invalid or expired API key.' } }, 401),
        });
        await expect(startVideo({ prompt: 'x' })).rejects.toThrow(/401.*— Invalid or expired API key\.$/);
    });

    it('throws when HeyGen returns nothing to follow', async () => {
        stubHeyGen({ 'POST /v3/video-agents': () => json({ data: {} }) });
        await expect(startVideo({ prompt: 'x' })).rejects.toThrow(/did not return/);
    });

    it('never calls HeyGen without a key', async () => {
        localStorage.clear();
        vi.stubEnv('VITE_HEYGEN_API_KEY', '');
        const fetchMock = stubHeyGen({});
        await expect(startVideo({ prompt: 'x' })).rejects.toThrow(/No HeyGen key/);
        expect(fetchMock).not.toHaveBeenCalled();
    });
});

describe('checkVideoStatus for a video', () => {
    const videoIs = (data: object) => stubHeyGen({ 'GET /v3/videos/vid_1': () => json({ data: { id: 'vid_1', ...data } }) });

    it.each(['pending', 'processing'])('reports %s while rendering', async (status) => {
        videoIs({ status, video_url: null });
        expect(await checkVideoStatus('vid_1')).toEqual({ status });
    });

    it('returns the download URL when completed', async () => {
        videoIs({ status: 'completed', video_url: 'https://files.heygen.ai/v.mp4' });
        expect(await checkVideoStatus('vid_1')).toEqual({ status: 'completed', videoUrl: 'https://files.heygen.ai/v.mp4' });
    });

    it('returns the reason when failed', async () => {
        videoIs({ status: 'failed', failure_code: 'rendering_failed', failure_message: 'Avatar not found.' });
        expect(await checkVideoStatus('vid_1')).toEqual({ status: 'failed', error: 'Avatar not found.' });
    });

    it('gives no reason when HeyGen gives none, so the page keeps its own advice', async () => {
        videoIs({ status: 'failed', failure_code: null, failure_message: null });
        expect((await checkVideoStatus('vid_1')).error).toBeUndefined();
    });

    it('stays unknown, not failed, on an HTTP error so polling continues', async () => {
        stubHeyGen({ 'GET /v3/videos/vid_1': () => json({ error: { code: 'rate_limit_exceeded', message: 'Slow down.' } }, 429) });
        const result = await checkVideoStatus('vid_1');
        expect(result.status).toBe('unknown');
        expect(result.error).toContain('Slow down.');
    });
});

describe('checkVideoStatus for a job with no video assigned yet', () => {
    async function jobWhoseSessionIs(data: object, status = 200) {
        const fetchMock = stubHeyGen({
            'POST /v3/video-agents': () =>
                json({ data: { session_id: 'sess_1', status: 'thinking', video_id: null, created_at: 1 } }),
            'GET /v3/video-agents/sess_1': () => json(data, status),
        });
        return { jobId: await startVideo({ prompt: 'x' }), fetchMock };
    }

    it('reports processing while the agent is still working', async () => {
        const { jobId } = await jobWhoseSessionIs({ data: { session_id: 'sess_1', status: 'thinking', video_id: null } });
        expect(await checkVideoStatus(jobId)).toEqual({ status: 'processing' });
    });

    it("reports a failed session with HeyGen's reason", async () => {
        const { jobId } = await jobWhoseSessionIs({
            data: { session_id: 'sess_1', status: 'failed', video_id: null, error: { code: 'free_tier_quota_exceeded', message: 'Out of credits.' } },
        });
        expect(await checkVideoStatus(jobId)).toEqual({ status: 'failed', error: 'Out of credits.' });
    });

    it('fails instead of waiting forever when the agent stops to ask a question', async () => {
        const { jobId } = await jobWhoseSessionIs({
            data: { session_id: 'sess_1', status: 'waiting_for_input', video_id: 'vid_never_rendered' },
        });
        expect((await checkVideoStatus(jobId)).status).toBe('failed');
    });

    it('stays unknown on an HTTP error so polling continues', async () => {
        const { jobId } = await jobWhoseSessionIs({ error: { code: 'rate_limit_exceeded', message: 'Slow down.' } }, 429);
        expect((await checkVideoStatus(jobId)).status).toBe('unknown');
    });
});
