import { createHmac } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { auth } from '#/auth/auth';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const currentOneTimeCode = (secret: string): string => {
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
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac('sha1', Buffer.from(bytes))
    .update(counter)
    .digest();
  const lastByte = digest.at(-1);
  if (lastByte === undefined) throw new Error('Missing TOTP digest');
  const offset = lastByte & 0xf;
  return ((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000)
    .toString()
    .padStart(6, '0');
};

/** Provision and verify a test authenticator through the existing auth API. */
export const provisionBrowserAuthenticator = async (): Promise<void> => {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (email === undefined || password === undefined)
    throw new Error('Browser-test admin credentials are missing');

  const signedIn = await auth.api.signInEmail({
    body: { email, password },
    asResponse: true,
  });
  const { user } = z
    .object({ user: z.object({ id: z.string() }) })
    .parse(await signedIn.json());
  const cookie = signedIn.headers
    .getSetCookie()
    .map((header) => header.split(';')[0])
    .join('; ');
  const enrollment = await auth.api.enableTwoFactor({
    body: { password, issuer: 'FleetERP' },
    headers: new Headers({ cookie }),
  });
  if (enrollment.method !== 'totp')
    throw new Error('Authenticator enrollment did not use TOTP');
  const secret = new URL(enrollment.totpURI).searchParams.get('secret');
  if (secret === null) throw new Error('Missing authenticator secret');
  await auth.api.verifyTOTP({
    body: { code: currentOneTimeCode(secret) },
    headers: new Headers({ cookie }),
  });

  const outputDirectory = fileURLToPath(
    new URL('../../web/test-results', import.meta.url),
  );
  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(
    `${outputDirectory}/authenticator.json`,
    JSON.stringify({ secret: enrollment.totpURI }),
  );
  const { internalAdapter } = await auth.$context;
  await internalAdapter.deleteUserSessions(user.id);
};

await provisionBrowserAuthenticator();
process.exit(0);
