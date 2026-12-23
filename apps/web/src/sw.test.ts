import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import { describe, expect, it, vi } from 'vitest';

const serviceWorker = readFileSync(
  new URL('../public/sw.js', import.meta.url),
  'utf8',
);

const fetchEvent = (pathname: string) => ({
  request: {
    method: 'GET',
    mode: 'navigate',
    url: `https://fleet.example${pathname}`,
  },
  respondWith: vi.fn(),
});

describe('service worker fetch handling', () => {
  it.each([
    '/api/auth/get-session',
    '/rpc/customers/list',
    '/files/report.pdf',
    '/print/invoices/42',
  ])(
    'does not cache same-origin %s navigation as the app shell',
    (pathname) => {
      const listeners = new Map<string, (event: unknown) => void>();
      const fetch = vi.fn();
      const cachePut = vi.fn();
      const caches = {
        open: vi.fn(async () => ({ put: cachePut })),
        match: vi.fn(),
      };
      const context = {
        self: {
          location: { origin: 'https://fleet.example' },
          addEventListener: (
            name: string,
            listener: (event: unknown) => void,
          ) => listeners.set(name, listener),
        },
        caches,
        fetch,
        URL,
        Response,
      };

      vm.runInNewContext(serviceWorker, context);
      const event = fetchEvent(pathname);
      listeners.get('fetch')?.(event);

      expect(event.respondWith).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      expect(cachePut).not.toHaveBeenCalled();
    },
  );
});
