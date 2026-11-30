import { sha1 } from '@noble/hashes/legacy.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

// Stands in for `node:crypto` in the demo build, for the two calls the request
// path makes: ids, and the stable hashes report columns are named by.
export const randomUUID = (): string => globalThis.crypto.randomUUID();

const ALGORITHMS = { sha1, sha256 } as const;

export const createHash = (algorithm: keyof typeof ALGORITHMS) => {
  let input = '';

  const hash = {
    update: (value: string) => {
      input += value;
      return hash;
    },
    digest: (_encoding: 'hex') =>
      bytesToHex(ALGORITHMS[algorithm](utf8ToBytes(input))),
  };

  return hash;
};
