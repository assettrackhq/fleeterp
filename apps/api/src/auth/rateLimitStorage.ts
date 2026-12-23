import { Redis } from 'ioredis';
import { env } from '#/lib/env';

/**
 * Better Auth's counter operations stay atomic in Redis: concurrent API
 * processes cannot both admit the last request, and a restart loses nothing.
 */
export const createAuthStorage = () => {
  const redis = new Redis(env.REDIS_URL, { keyPrefix: env.AUTH_REDIS_PREFIX });

  return {
    get: (key: string) => redis.get(key),
    set: (key: string, value: string, ttl?: number) =>
      ttl === undefined
        ? redis.set(key, value).then(() => undefined)
        : redis.set(key, value, 'EX', ttl).then(() => undefined),
    delete: (key: string) => redis.del(key).then(() => undefined),
    getAndDelete: (key: string) => redis.getdel(key),
    increment: (key: string, ttl: number) =>
      redis.eval(
        `local value = redis.call('INCR', KEYS[1])
if value == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return value`,
        1,
        key,
        ttl.toString(),
      ) as Promise<number>,
  };
};
