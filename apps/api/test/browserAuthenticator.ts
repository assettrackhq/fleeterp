import { createHmac } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { auth } from '#/auth/auth';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const currentCode = (secret: string): string => {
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
  const last = digest.at(-1);
  if (last === undefined) throw new Error('Missing TOTP digest');
  return ((digest.readUInt32BE(last & 0xf) & 0x7fffffff) % 1_000_000)
    .toString()
    .padStart(6, '0');
};

/** Enroll through Better Auth, which keeps the test browser's login real. */
const provide = async (): Promise<void> => {
  const email = process.env.ADMIN_EMAIL ?? '';
  const password = process.env.ADMIN_PASSWORD ?? '';
  const signedIn = await auth.api.signInEmail({
    body: { email, password },
    asResponse: true,
  });
  const { user } = z
    .object({ user: z.object({ id: z.string() }) })
    .parse(await signedIn.json());
  const cookie = signedIn.headers
    .getSetCookie()
    .map((v) => v.split(';')[0])
    .join('; ');
  const enrollment = await auth.api.enableTwoFactor({
    body: { password, issuer: 'FleetERP' },
    headers: new Headers({ cookie }),
  });
  if (enrollment.method !== 'totp') throw new Error('Expected TOTP enrollment');
  const secret = new URL(enrollment.totpURI).searchParams.get('secret');
  if (secret === null) throw new Error('Missing authenticator secret');
  await auth.api.verifyTOTP({
    body: { code: currentCode(secret) },
    headers: new Headers({ cookie }),
  });

  const directory = fileURLToPath(
    new URL('../../web/test-results', import.meta.url),
  );
  mkdirSync(directory, { recursive: true });
  writeFileSync(
    `${directory}/authenticator.json`,
    JSON.stringify({ secret: enrollment.totpURI }),
  );
  const { internalAdapter } = await auth.$context;
  await internalAdapter.deleteUserSessions(user.id);
};

await provide();
process.exit(0);
