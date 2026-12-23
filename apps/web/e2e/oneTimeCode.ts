import { createHmac } from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const decodeOneTimeSecret = (secret: string): Buffer => {
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const character of secret.replace(/=+$/u, '')) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  return Buffer.from(bytes);
};

/** The shared fixture provisioner and browser see the same authenticator clock. */
export const currentOneTimeCode = (
  secret: string,
  timestamp = Date.now(),
): string => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(timestamp / 30_000)));
  const digest = createHmac('sha1', decodeOneTimeSecret(secret))
    .update(counter)
    .digest();
  const lastByte = digest.at(-1);
  if (lastByte === undefined)
    throw new Error('Unable to read the TOTP digest.');
  const offset = lastByte & 0xf;
  return ((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000)
    .toString()
    .padStart(6, '0');
};
