import { fileURLToPath } from 'node:url';

import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

import { env } from '#/lib/env';

/**
 * Brings the database up to the latest migration — what a deploy runs before
 * the API starts. `pnpm db:migrate` does the same through drizzle-kit, which is
 * a development dependency the production image does not carry; both record
 * what they applied in the same table.
 */
const client = postgres(env.DATABASE_URL, { max: 1 });

try {
  await migrate(drizzle(client), {
    migrationsFolder: fileURLToPath(new URL('./migrations', import.meta.url)),
  });
  console.log('Migrations applied.');
} finally {
  await client.end();
}
