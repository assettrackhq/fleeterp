import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('apiUrl', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses same-origin paths even when a development API URL exists', async () => {
    vi.stubEnv('VITE_DEMO', 'false');
    vi.stubEnv('VITE_API_URL', 'https://api.example.com');

    const { apiUrl } = await import('./apiUrl');

    expect(apiUrl('')).toBe('');
    expect(apiUrl('/rpc')).toBe('/rpc');
    expect(apiUrl('/files/file-1')).toBe('/files/file-1');
  });

  it('uses the intercepted origin only in demo builds', async () => {
    vi.stubEnv('VITE_DEMO', 'true');
    vi.stubEnv('VITE_API_URL', 'https://api.demo.invalid');

    const { apiUrl } = await import('./apiUrl');

    expect(apiUrl('/print/customers/42')).toBe(
      'https://api.demo.invalid/print/customers/42',
    );
  });
});
