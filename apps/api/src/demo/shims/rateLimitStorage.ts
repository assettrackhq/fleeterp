import type { SecondaryStorage } from 'better-auth/db';

/** A browser demo has one visitor and no Redis; keep its storage local. */
export const createAuthStorage = (): SecondaryStorage => {
  const values = new Map<string, string>();

  return {
    get: async (key) => values.get(key) ?? null,
    getAndDelete: async (key) => {
      const value = values.get(key) ?? null;
      values.delete(key);
      return value;
    },
    set: async (key, value) => {
      values.set(key, value);
    },
    delete: async (key) => {
      values.delete(key);
    },
    increment: async (key) => {
      const count = Number(values.get(key) ?? 0) + 1;
      values.set(key, String(count));
      return count;
    },
  };
};
