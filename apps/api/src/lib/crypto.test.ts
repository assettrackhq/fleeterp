import { Buffer } from 'node:buffer';

import { describe, expect, it } from 'vitest';

import { decryptSecret, encryptSecret } from './crypto';

describe('credential encryption', () => {
  it('round-trips a secret', () => {
    const secret = 'hunter2-but-longer';

    expect(decryptSecret(encryptSecret(secret))).toBe(secret);
  });

  it('gives a different ciphertext each time', () => {
    expect(encryptSecret('same')).not.toBe(encryptSecret('same'));
  });

  it('refuses a tampered ciphertext rather than decrypting it', () => {
    const [iv, tag, ciphertext = ''] = encryptSecret('original').split('.');
    // Flip a bit in the first byte: editing the last base64url character can
    // land on padding bits and decode to the same bytes.
    const bytes = Buffer.from(ciphertext, 'base64url');

    bytes.writeUInt8(bytes.readUInt8(0) ^ 0b1, 0);

    expect(() =>
      decryptSecret(`${iv}.${tag}.${bytes.toString('base64url')}`),
    ).toThrow();
  });

  it('refuses a malformed value', () => {
    expect(() => decryptSecret('nonsense')).toThrow(/Malformed/);
  });
});
