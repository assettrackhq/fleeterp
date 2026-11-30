import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const envFile = join(dirname(fileURLToPath(import.meta.url)), '../..', '.env');

/**
 * Tests run against a real Postgres, never a mock of one.
 *
 * Every interesting thing this layer does — tenant scoping, keyset pagination,
 * a date filter that means a whole day, a JSONB money comparison — is SQL. A
 * mocked database would assert that the code calls the functions the test
 * expects it to call, which is the same code twice and no evidence.
 *
 * The database is a separate one (`…_test`), created and migrated by
 * `test/globalSetup.ts`, so a test run cannot touch development data.
 */
// The repo-root `.env` — the same file the application reads, loaded here
// because the test database has to live on the same server the developer's
// does. Real environment variables still win; `loadEnvFile` does not overwrite.
if (existsSync(envFile)) process.loadEnvFile(envFile);

/**
 * The development database's server, with `_test` on the end of the name.
 *
 * Derived rather than hardcoded: whichever host `DATABASE_URL` reaches is the
 * one Postgres the machine actually has, and a test suite that guesses
 * `localhost` on a machine where something else holds 5432 fails with an error
 * that says nothing about why.
 */
const testDatabaseFrom = (url: string | undefined): string | undefined => {
  if (url === undefined) return undefined;

  const parsed = new URL(url);

  parsed.pathname = `/${parsed.pathname.slice(1).replace(/(_test)?$/, '_test')}`;

  return parsed.toString();
};

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  testDatabaseFrom(process.env.DATABASE_URL) ??
  'postgres://fleeterp:fleeterp@localhost:5432/fleeterp_test';

// Set on this process too, not only on the workers: `globalSetup` creates and
// migrates the database from here, before a worker exists. Assigned rather than
// defaulted, so a stray DATABASE_URL in the shell cannot point a test run at
// the development database.
process.env.DATABASE_URL = testDatabaseUrl;
process.env.NODE_ENV = 'test';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./test/globalSetup.ts'],
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      // The rest of the schema `lib/env.ts` insists on. Values that are only
      // ever parsed, never dialled.
      BETTER_AUTH_SECRET: 'test'.repeat(8),
      BETTER_AUTH_URL: 'http://localhost:3000',
      WEB_ORIGIN: 'http://localhost:5174',
      REDIS_URL: 'redis://localhost:6379',
      CREDENTIALS_ENCRYPTION_KEY: 'key-'.repeat(8),
    },
  },
});
