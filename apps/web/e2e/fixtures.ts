import { createHmac } from 'node:crypto';
import { expect, test as base } from '@playwright/test';
import { z } from 'zod';
import { browserTest } from './settings';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const authenticationSchema = z.object({ totpURI: z.url() });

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

const currentOneTimeCode = (secret: string): string => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac('sha1', decodeOneTimeSecret(secret))
    .update(counter)
    .digest();
  const lastByte = digest.at(-1);
  if (lastByte === undefined) throw new Error('Unable to read the TOTP digest.');
  const offset = lastByte & 0xf;
  return ((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000)
    .toString()
    .padStart(6, '0');
};

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(browserTest.adminEmail);
    await page
      .getByLabel('Password', { exact: true })
      .fill(browserTest.adminPassword);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Verify and sign in' }),
    ).toBeVisible();

    // Enroll through the public auth API rather than weakening the mandatory
    // administrator check or writing a secret directly to the test database.
    const enrollmentResponse = await page.request.post(
      `${browserTest.apiOrigin}/api/auth/two-factor/enable`,
      {
        data: { password: browserTest.adminPassword },
        headers: { origin: browserTest.webOrigin },
      },
    );
    expect(enrollmentResponse.ok()).toBe(true);
    const { totpURI } = authenticationSchema.parse(
      await enrollmentResponse.json(),
    );
    const secret = z
      .string()
      .regex(/^[A-Z2-7]+=*$/u)
      .parse(new URL(totpURI).searchParams.get('secret'));
    await page
      .getByLabel('Authentication code')
      .fill(currentOneTimeCode(secret));
    await page.getByRole('button', { name: 'Verify and sign in' }).click();
    await expect(
      page.getByRole('link', { name: 'Customers', exact: true }),
    ).toBeVisible();
    await use(page);
  },
});
export { expect };
