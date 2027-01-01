import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({ supabase: {} }));

async function loadWithWebhook(url: string) {
    vi.resetModules();
    vi.stubEnv('VITE_N8N_CAMPAIGN_LAUNCH_WEBHOOK', url);
    vi.stubEnv('VITE_N8N_SEND_TEST_EMAIL_WEBHOOK', url);
    return import('./executionService');
}

describe('triggerWebhook', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('never calls a configured webhook for a demo campaign', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        const { triggerWebhook } = await loadWithWebhook('https://n8n.example/hook');
        const result = await triggerWebhook('send_test', { campaign_id: 'demo-happiness-001' });
        expect(result).toEqual({ success: true, simulated: true });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('says so when a real campaign has no webhook', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { triggerWebhook } = await loadWithWebhook('');
        const result = await triggerWebhook('campaign_launched', { campaign_id: 'abc' });
        expect(result).toMatchObject({ success: false, notConfigured: true });
    });

    it('reports a failing webhook as a failure', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500, statusText: 'Oops' }));
        const { triggerWebhook } = await loadWithWebhook('https://n8n.example/hook');
        const result = await triggerWebhook('campaign_launched', { campaign_id: 'abc' });
        expect(result.success).toBe(false);
        expect(result.notConfigured).toBeUndefined();
    });
});
