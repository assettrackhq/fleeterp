import { readFileSync } from 'node:fs';
import { z } from 'zod';

const fixtureSchema = z.object({
  id: z.uuid(),
  recordNumber: z.string(),
  assetId: z.uuid(),
  customerName: z.string().min(1),
});

const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));

const authenticatorSchema = z.object({ secret: z.url() });
const authenticator = authenticatorSchema.parse(
  readJson('../test-results/authenticator.json'),
);
const fixtures = fixtureSchema.parse(readJson('../test-results/fixtures.json'));

export const browserFixtures = {
  ...fixtures,
  authenticatorSecret: z
    .string()
    .regex(/^[A-Z2-7]+=*$/u)
    .parse(new URL(authenticator.secret).searchParams.get('secret')),
};
