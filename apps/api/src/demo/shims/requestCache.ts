// Stands in for lib/requestCache.ts in the demo build. AsyncLocalStorage has
// no browser equivalent, so every read loads afresh — which is what the real
// cache does outside a request anyway.
export const withRequestCache = <T>(handle: () => Promise<T>): Promise<T> =>
  handle();

export const cachedForRequest = <T>(
  _key: string,
  load: () => Promise<T>,
): Promise<T> => load();
