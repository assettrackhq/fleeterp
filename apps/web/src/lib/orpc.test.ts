import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('oRPC link', () => {
  it('resolves the RPC path against each current browser origin', async () => {
    vi.stubEnv('VITE_DEMO', 'false');
    vi.stubEnv('VITE_API_URL', 'https://must-not-be-used.invalid');

    const browserLocation = { origin: 'https://one.example.com' };

    vi.stubGlobal('location', browserLocation);

    const requestUrls: string[] = [];
    const fetchMock = vi.fn((request: Request) => {
      requestUrls.push(request.url);
      return Promise.reject(new Error('Stop after URL capture'));
    });

    vi.stubGlobal('fetch', fetchMock);

    const { client } = await import('./orpc');

    await expect(client.session.get()).rejects.toThrow(
      'Stop after URL capture',
    );

    browserLocation.origin = 'https://two.example.com';

    await expect(client.session.get()).rejects.toThrow(
      'Stop after URL capture',
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const urls = requestUrls.map((requestUrl) => new URL(requestUrl));

    expect(urls.map((url) => `${url.origin}${url.pathname}`)).toEqual([
      'https://one.example.com/rpc/session/get',
      'https://two.example.com/rpc/session/get',
    ]);
  });
});
