import { defineConfig } from 'vitest/config';

import {
  applyWorktreeEnv,
  worktreeDatabaseUrl,
} from '../../scripts/worktreeEnv.mjs';

/**
 * Tests run against a real Postgres, never a mock of one.
 *
 * Every interesting thing this layer does — tenant scoping, keyset pagination,
 * a date filter that means a whole day, a JSONB money comparison — is SQL. A
 * mocked database would assert that the code calls the functions the test
 * expects it to call, which is the same code twice and no evidence.
 *
 * The database is a separate one (`…_test`), created and migrated by
 * `test/globalSetup.ts`, so a test run cannot touch development data. Its name
 * also contains this worktree path's stable id. TEST_DATABASE_URL remains an
 * explicit override for CI and for a deliberately chosen disposable database.
 * Real environment variables and the repo-root .env still win over defaults.
 */
applyWorktreeEnv();

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? worktreeDatabaseUrl(true);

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
    // Two worktrees share Postgres. Uncapped CPU-based pools can each open
    // hundreds of connections and turn otherwise green suites into timeouts.
    maxWorkers: 2,
    // Fixtures create many records serially; parallel worktrees need more
    // than ten seconds without making individual assertion timeouts longer.
    hookTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      // The rest of the schema `lib/env.ts` insists on. Values that are only
      // ever parsed, never dialled.
      BETTER_AUTH_SECRET: 'test'.repeat(8),
      BETTER_AUTH_URL: 'http://localhost:3000',
      WEB_ORIGIN: 'http://localhost:5174',
      REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
      CREDENTIALS_ENCRYPTION_KEY: 'key-'.repeat(8),
    },
  },
});
