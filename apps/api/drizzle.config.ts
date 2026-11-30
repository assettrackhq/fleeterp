import { defineConfig } from 'drizzle-kit';

import './src/lib/loadEnv';

// Reads process.env directly rather than importing lib/env: drizzle-kit and
// other tooling load this file eagerly, and a config that throws when one
// unrelated variable is missing makes every tool fail for the wrong reason.
const url = process.env.DATABASE_URL;

if (url === undefined) {
  throw new Error('DATABASE_URL is required to run drizzle-kit');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dbCredentials: { url },
  casing: 'snake_case',
});
