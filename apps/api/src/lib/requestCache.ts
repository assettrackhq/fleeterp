import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * A cache that lives exactly as long as one request.
 *
 * The catalogue is read per request and per workspace, and one request reads it
 * many times: a list resolves its object, then the target object of every
 * relation field it renders — five or ten identical pairs of queries to answer
 * one call. Memoising it for the request removes the repetition without the
 * problem a longer-lived cache has, which is that an administrator's edit to a
 * select option has to wait for something to expire. Here the next request
 * already sees it.
 *
 * Outside a request — the seed, the worker, a test calling a service directly —
 * there is no store and every call loads afresh.
 */
const storage = new AsyncLocalStorage<Map<string, unknown>>();

export const withRequestCache = <T>(handle: () => Promise<T>): Promise<T> =>
  storage.run(new Map(), handle);

export const cachedForRequest = <T>(
  key: string,
  load: () => Promise<T>,
): Promise<T> => {
  const store = storage.getStore();

  if (store === undefined) return load();

  const cached = store.get(key);

  if (cached !== undefined) return cached as Promise<T>;

  const pending = load();

  store.set(key, pending);
  // A failure is not worth remembering for the rest of the request, and the
  // caller still sees the rejection: this handler observes a copy.
  void pending.catch(() => store.delete(key));

  return pending;
};
