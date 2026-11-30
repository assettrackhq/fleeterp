import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Loads the repo-root `.env` before anything reads `process.env`.
 *
 * Node has done this natively since 20.12 (`process.loadEnvFile`), so there is
 * no dotenv dependency here. It has to be a side-effecting module imported
 * first, because `lib/env.ts` parses the environment at import time.
 *
 * Real environment variables always win — `loadEnvFile` does not overwrite what
 * is already set, so a container or CI that injects config is unaffected.
 */
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const envFile = join(repoRoot, '.env');

if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}
