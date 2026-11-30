import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

/**
 * Creates the test database if it is not there and brings it up to the current
 * migration, once per run.
 *
 * Creating it here rather than in CI configuration means `pnpm test` works on a
 * clone with nothing but `docker compose up -d` — and the same code path runs
 * on a developer's machine and on the runner.
 */
const setup = async (): Promise<void> => {
  const url = process.env.DATABASE_URL;

  if (url === undefined) throw new Error('DATABASE_URL is not set for tests');

  const databaseName = new URL(url).pathname.slice(1);

  if (!databaseName.endsWith('_test')) {
    // A misconfigured DATABASE_URL would otherwise migrate — and the tests
    // would then truncate — whatever database it happens to point at.
    throw new Error(
      `Refusing to run tests against "${databaseName}": the test database name must end in _test`,
    );
  }

  const maintenanceUrl = new URL(url);
  maintenanceUrl.pathname = '/postgres';

  const maintenance = postgres(maintenanceUrl.toString(), { max: 1 });

  try {
    const existing = await maintenance`
      select 1 from pg_database where datname = ${databaseName}
    `;

    if (existing.length === 0) {
      await maintenance.unsafe(`create database "${databaseName}"`);
    }
  } finally {
    await maintenance.end();
  }

  const client = postgres(url, { max: 1 });

  try {
    await migrate(drizzle(client), {
      migrationsFolder: `${import.meta.dirname}/../src/db/migrations`,
    });
  } finally {
    await client.end();
  }
};

export default setup;
