# HeyGen webhook setup (advanced, optional)

By default, MiCA polls HeyGen every 15 seconds while a video is being generated. This works fine for most users — videos take 8–10 minutes, and the dashboard reflects completion as soon as the next poll lands.

If you'd rather have HeyGen **push** completion events instead of MiCA polling for them, you can wire up a webhook. This is purely a performance / cost optimization (fewer API calls). Functionality is identical.

**Skip this entire document unless you specifically want push-based updates.** Polling works.

---

## What changes with a webhook

| | Polling (default) | Webhook (this doc) |
|---|---|---|
| HeyGen API calls per video | ~32–40 | 1 |
| Time-to-completion in UI | up to 15 seconds after HeyGen finishes | within ~1 second of HeyGen finishing |
| Setup effort | none | 15–30 minutes |
| Self-host requirement | none | a publicly reachable HTTPS endpoint |

For `v0.1.0` the polling path is the recommended default. The webhook path requires deploying a Supabase Edge Function (or any other public HTTPS endpoint) and is suitable for users who already self-host with custom infrastructure.

---

## Prerequisites

- A Supabase project (you already have this — same one as the app)
- The Supabase CLI installed locally: `npm install -g supabase`
- A HeyGen account on a plan that supports webhooks (check HeyGen's docs for current plan tiers)

---

## Step 1 — Create a Supabase Edge Function

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase functions new heygen-webhook
```

This creates `supabase/functions/heygen-webhook/index.ts`. Replace its contents with:

```ts
// supabase/functions/heygen-webhook/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const WEBHOOK_SECRET = Deno.env.get('HEYGEN_WEBHOOK_SECRET');

// HeyGen signs the raw request body with HMAC-SHA256 and sends the hex digest
// in the `signature` header. crypto.subtle.verify compares in constant time.
async function isFromHeyGen(rawBody: string, signature: string | null): Promise<boolean> {
  if (!WEBHOOK_SECRET || !signature || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'],
  );
  const digest = Uint8Array.from(signature.match(/../g)!, (hex) => parseInt(hex, 16));
  return crypto.subtle.verify('HMAC', key, digest, encoder.encode(rawBody));
}

Deno.serve(async (req) => {
  // Verify before parsing: re-serialized JSON would not match the signature.
  const rawBody = await req.text();
  if (!(await isFromHeyGen(rawBody, req.headers.get('signature')))) {
    return new Response('Unauthorized', { status: 401 });
  }

  let body: { event_type?: string; event_data?: { video_id?: string; url?: string } };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return new Response('Bad JSON', { status: 400 });
  }

  const videoId = body?.event_data?.video_id;
  if (!videoId) return new Response('Missing video_id', { status: 400 });

  // Map HeyGen event_type → MiCA video_status
  let videoStatus: string | null = null;
  let videoUrl: string | null = null;
  switch (body.event_type) {
    case 'avatar_video.success':
      videoStatus = 'completed';
      videoUrl = body.event_data?.url ?? null;
      break;
    case 'avatar_video.fail':
      videoStatus = 'failed';
      break;
    default:
      return new Response('OK (ignored event)', { status: 200 });
  }

  const updates: Record<string, string> = { video_status: videoStatus };
  if (videoUrl) updates.video_url = videoUrl;

  const { error } = await supabase
    .from('campaigns')
    .update(updates)
    .eq('heygen_video_id', videoId);

  if (error) {
    console.error('Update failed:', error);
    return new Response(`DB update failed: ${error.message}`, { status: 500 });
  }
  return new Response('OK', { status: 200 });
});
```

> **Note:** This handler writes the HeyGen URL straight to `video_url`. HeyGen URLs expire after a TTL (typically 7–30 days). For permanent storage, the Edge Function would also need to download the MP4 and upload it to the `campaign-videos` bucket. The simplest pattern is to leave that to the existing client-side `persistVideoToStorage` — the Dashboard's poll loop will run the upload the first time someone opens the campaign after webhook fires. Slightly more code; same result.

## Step 2 — Deploy the function

```bash
supabase functions deploy heygen-webhook --no-verify-jwt
```

The `--no-verify-jwt` flag is important: HeyGen doesn't send Supabase auth tokens; the function checks HeyGen's signature instead. Until you set the secret in Step 3 it rejects every call.

The function URL will be:

```
https://<your-project-ref>.supabase.co/functions/v1/heygen-webhook
```

## Step 3 — Register the webhook with HeyGen

```bash
curl -X POST https://api.heygen.com/v3/webhooks/endpoints \
  -H "X-Api-Key: $HEYGEN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"url": "<the function URL from Step 2>", "events": ["avatar_video.success", "avatar_video.fail"]}'
```

The response includes a `secret` starting with `whsec_`. HeyGen generates it and shows it only once, so save it straight away:

```bash
supabase secrets set HEYGEN_WEBHOOK_SECRET=<the whsec_ secret from the response>
```

> **Not yet confirmed with a live account:** MiCA's videos come from HeyGen's Video Agent, and HeyGen also lists `video_agent.success` and `video_agent.fail` events without documenting their contents. If the `avatar_video.*` events never arrive, polling still completes the campaign.

## Step 4 — Disable polling on the client (optional)

With the webhook reliably writing to `campaigns.video_status`, you can reduce or remove the client-side polling. The simplest way: change the poll interval in `src/pages/Campaign/Dashboard.tsx` from `15000` to a much larger number (e.g., `120000` — every 2 minutes) so it acts as a safety net but doesn't hammer HeyGen.

Do **not** remove the polling loop entirely — keep it as a fallback so a missed webhook doesn't strand a campaign in `'generating'` forever.

## Step 5 — Test

1. Open MiCA and trigger a real campaign (non-demo mode).
2. Watch your Edge Function logs: `supabase functions logs heygen-webhook --tail`.
3. When the video completes, you should see one POST with `event_type: avatar_video.success`, then the campaign row's `video_status` flips to `completed` in Supabase.

---

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `401 Unauthorized` in function logs | The `signature` header doesn't match `HEYGEN_WEBHOOK_SECRET`. Check that you saved the `whsec_` secret from Step 3; rotating it in HeyGen invalidates the old one immediately. |
| Function returns 200 but the campaign never updates | Check `heygen_video_id` actually matches what HeyGen sends. Run `select id, heygen_video_id from campaigns where heygen_video_id is not null;` in Supabase SQL Editor. A value starting with `session:` means HeyGen hadn't assigned a video id when the job was accepted, so the webhook can't match it; polling completes that campaign. |
| Webhook never fires at all | HeyGen's webhook config might be paused; check the Webhooks page in HeyGen dashboard. Some plan tiers have webhook delivery disabled. |
| `video_url` is null after webhook | HeyGen sometimes sends success events without the URL on the first delivery. Polling will pick it up on the next run. |

---

*This doc is optional. The default polling implementation is fine for personal use, small teams, and most production scenarios. Webhooks are recommended only if you're running MiCA at meaningful scale or want sub-second reactivity.*
