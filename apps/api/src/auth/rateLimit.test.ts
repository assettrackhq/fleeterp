import { Redis } from 'ioredis';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { env } from '#/lib/env';
import { auth } from './auth';
import { createAuthStorage } from './rateLimitStorage';

beforeAll(() => {
  expect(auth.options.rateLimit.customRules['/sign-in/email']).toEqual({
    window: 60,
    max: 10,
  });
  // A small test-only threshold avoids ten password-hash failures per request
  // while exercising the same endpoint matcher and shared Redis store.
  auth.options.rateLimit.customRules['/sign-in/email'] = {
    window: 60,
    max: 3,
  };
});

const clients: Redis[] = [];
const redis = () => {
  const client = new Redis(process.env.REDIS_URL ?? '');
  clients.push(client);
  return client;
};

const keys = ['fleeterp-rate-limit-client-a', 'fleeterp-rate-limit-client-b'];
const requestKeys = [
  '198.51.100.10|/sign-in/email',
  '198.51.100.20|/sign-in/email',
];

afterEach(async () => {
  const client = redis();
  await client.del(
    ...[...keys, ...requestKeys].map((key) => `${env.AUTH_REDIS_PREFIX}${key}`),
  );
  await Promise.all(clients.map((entry) => entry.quit()));
  clients.length = 0;
});

describe('sign-in rate limiting', () => {
  it('keeps client counters separate and persistent across new stores', async () => {
    const first = createAuthStorage();
    const second = createAuthStorage();
    const [clientA = '', clientB = ''] = keys;

    expect(await first.increment(clientA, 60)).toBe(1);
    expect(await first.increment(clientA, 60)).toBe(2);
    expect(await second.increment(clientB, 60)).toBe(1);

    // Creating a new store is what the request path does after an API restart.
    expect(await second.increment(clientA, 60)).toBe(3);

    const inspector = redis();
    expect(await inspector.get(`${env.AUTH_REDIS_PREFIX}${clientA}`)).toBe('3');
    expect(await inspector.get(`${env.AUTH_REDIS_PREFIX}${clientB}`)).toBe('1');
  });

  it('limits separate proxy clients despite changes to the spoofable forwarded chain', async () => {
    const trySignIn = (ip: string, spoofedChain: string) =>
      auth.handler(
        new Request('http://localhost:3000/api/auth/sign-in/email', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            origin: 'http://localhost:5174',
            'x-real-ip': ip,
            'x-forwarded-for': spoofedChain,
          },
          body: JSON.stringify({ email: 'invalid', password: 'wrong' }),
        }),
      );

    const [clientA = '', clientB = ''] = requestKeys.map(
      (key) => key.split('|')[0],
    );
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(
        (await trySignIn(clientA, `203.0.113.${attempt}`)).status,
      ).not.toBe(429);
    }

    expect((await trySignIn(clientB, '203.0.113.99')).status).not.toBe(429);
    expect((await trySignIn(clientA, '198.51.100.20')).status).toBe(429);
  });

  it('reads the proxy-overwritten client address first', () => {
    expect(auth.options.advanced?.ipAddress?.ipAddressHeaders?.[0]).toBe(
      'x-real-ip',
    );
    expect(auth.options.rateLimit).toMatchObject({
      enabled: true,
      storage: 'secondary-storage',
      customRules: { '/sign-in/email': { window: 60, max: 3 } },
    });
  });
});
