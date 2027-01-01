import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({
    supabase: {
        storage: {
            from: () => ({
                upload: async () => ({ error: null }),
                getPublicUrl: () => ({ data: { publicUrl: 'https://storage.test/image.jpg' } }),
            }),
        },
    },
}));

import { RELAY_MISSING_MESSAGE, generateImage, isRelayMissing } from './imageService';

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const html = (status: number) =>
    new Response('<!doctype html>', { status, headers: { 'content-type': 'text/html' } });

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const calls = (method: string) =>
    fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === method).map(([url]) => url);

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('mica_api_REPLICATE_API_TOKEN', 'r8_test');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
});

const started = {
    id: 'abc123',
    status: 'starting',
    urls: { get: 'https://api.replicate.com/v1/predictions/abc123' },
};
const done = { ...started, status: 'succeeded', output: 'https://replicate.delivery/x.jpg' };

describe('generateImage through the relay', () => {
    it('creates and polls on the same site', async () => {
        fetchMock
            .mockResolvedValueOnce(json(started, 201))
            .mockResolvedValueOnce(json(done))
            .mockResolvedValueOnce(new Response('image'));
        const result = generateImage({ prompt: 'a lotus' });
        await vi.runAllTimersAsync();

        expect(await result).toBe('https://storage.test/image.jpg');
        expect(calls('POST')).toEqual(['/api/replicate/models/google/nano-banana-pro/predictions']);
        expect(calls('GET')[0]).toBe('/api/replicate/predictions/abc123');
    });

    it('keeps waiting for the same image when a status check fails briefly', async () => {
        fetchMock
            .mockResolvedValueOnce(json(started, 201))
            .mockResolvedValueOnce(html(502))
            .mockResolvedValueOnce(json({ detail: 'busy' }, 429))
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockResolvedValueOnce(json(done))
            .mockResolvedValueOnce(new Response('image'));
        const result = generateImage({ prompt: 'a lotus' });
        await vi.runAllTimersAsync();

        expect(await result).toBe('https://storage.test/image.jpg');
        expect(calls('POST')).toHaveLength(1);
    });

    it('explains when the site has no relay', async () => {
        fetchMock.mockImplementation(async () => html(200));
        const result = expect(generateImage({ prompt: 'a lotus' })).rejects.toThrow(RELAY_MISSING_MESSAGE);
        await vi.runAllTimersAsync();
        await result;
    });
});

describe('isRelayMissing', () => {
    it.each([200, 404, 405])('is true for a web page with status %i', (status) => {
        expect(isRelayMissing(html(status))).toBe(true);
    });
    it.each([429, 502, 504])('is false for a busy or failing relay (%i)', (status) => {
        expect(isRelayMissing(html(status))).toBe(false);
    });
    it('is false for a rejected token', () => {
        expect(isRelayMissing(json({ detail: 'Unauthenticated' }, 401))).toBe(false);
    });
});
