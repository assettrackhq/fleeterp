import { describe, expect, it } from 'vitest';

import { cachedForRequest, withRequestCache } from './requestCache';

describe('the request cache', () => {
  it('loads once inside a request', async () => {
    let loads = 0;
    const load = async () => {
      loads += 1;
      return loads;
    };

    const [first, second] = await withRequestCache(async () =>
      Promise.all([
        cachedForRequest('catalogue', load),
        cachedForRequest('catalogue', load),
      ]),
    );

    expect(loads).toBe(1);
    expect(first).toBe(second);
  });

  it('keeps separate keys apart', async () => {
    const values = await withRequestCache(async () => [
      await cachedForRequest('a', async () => 'a'),
      await cachedForRequest('b', async () => 'b'),
    ]);

    expect(values).toEqual(['a', 'b']);
  });

  it('does not carry anything between requests', async () => {
    let loads = 0;
    const load = async () => {
      loads += 1;
      return loads;
    };

    await withRequestCache(() => cachedForRequest('catalogue', load));
    await withRequestCache(() => cachedForRequest('catalogue', load));

    expect(loads).toBe(2);
  });

  it('forgets a failed load, so the next call retries', async () => {
    let attempts = 0;
    const load = async () => {
      attempts += 1;

      if (attempts === 1) throw new Error('database is asleep');

      return attempts;
    };

    await withRequestCache(async () => {
      await expect(cachedForRequest('catalogue', load)).rejects.toThrow(
        'database is asleep',
      );

      await expect(cachedForRequest('catalogue', load)).resolves.toBe(2);
    });
  });

  it('loads on every call outside a request', async () => {
    let loads = 0;
    const load = async () => {
      loads += 1;
      return loads;
    };

    await cachedForRequest('catalogue', load);
    await cachedForRequest('catalogue', load);

    expect(loads).toBe(2);
  });
});
