import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';

import { env } from './env';

/**
 * Symmetric encryption for credentials at rest — currently the workspace SMTP
 * passwords.
 *
 * AES-256-GCM: the tag makes a tampered ciphertext fail to decrypt rather than
 * decrypt into something else. `CREDENTIALS_ENCRYPTION_KEY` is a passphrase of
 * any length ≥ 32, so it is hashed to the exact 32 bytes the cipher needs.
 */
const key = createHash('sha256')
  .update(env.CREDENTIALS_ENCRYPTION_KEY)
  .digest();

export const encryptSecret = (plaintext: string): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  // iv.tag.ciphertext — self-contained, so rotating the key is a re-encrypt
  // pass over the column and not a schema change.
  return [iv, cipher.getAuthTag(), ciphertext]
    .map((part) => part.toString('base64url'))
    .join('.');
};

/**
 * The one reader is the mail worker, which needs the SMTP password to open a
 * connection. It runs in its own process (`pnpm worker`), so a request handler
 * that reached for this would be doing something visibly out of place — there
 * is still no read schema in `@fleeterp/contracts` that a password could be
 * returned in.
 */
export const decryptSecret = (value: string): string => {
  const [iv, tag, ciphertext] = value
    .split('.')
    .map((part) => Buffer.from(part, 'base64url'));

  if (iv === undefined || tag === undefined || ciphertext === undefined) {
    throw new Error('Malformed ciphertext');
  }

  const decipher = createDecipheriv('aes-256-gcm', key, iv);

  decipher.setAuthTag(tag);

  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString('utf8');
};
