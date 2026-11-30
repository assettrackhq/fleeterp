import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

import { DEMO_ACCOUNT } from './credentials';
import { rebrand } from './rebrand';

/**
 * Builds the database the public demo opens in the browser.
 *
 * PGlite is Postgres compiled to WebAssembly, so the demo runs the real
 * migrations, the real bootstrap and the real seed — served here over the
 * wire protocol, so those scripts connect to it exactly as they connect to
 * Postgres and need no demo branch of their own. The data directory is then
 * written out as one archive that `demo/database.ts` loads.
 *
 * Run: pnpm --filter @fleeterp/api demo:snapshot [out-file]
 */
const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outFile = resolve(
  process.argv[2] ?? resolve(apiRoot, '../web/.demo/snapshot.tar.gz'),
);
const PORT = 55_432;

const database = await PGlite.create({ extensions: { pg_trgm } });
const server = new PGLiteSocketServer({
  db: database,
  host: '127.0.0.1',
  port: PORT,
  // postgres.js opens a pool; the server queues them onto PGlite's one session.
  maxConnections: 10,
});

await server.start();

// Placeholders that satisfy lib/env.ts: none of these scripts signs a cookie,
// sends mail or queues a job.
const env = {
  ...process.env,
  NODE_ENV: 'production',
  DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${PORT}/postgres`,
  BETTER_AUTH_SECRET: 'demo-snapshot-secret-demo-snapshot-secret',
  BETTER_AUTH_URL: 'http://localhost:3000',
  WEB_ORIGIN: 'http://localhost:5174',
  REDIS_URL: 'redis://localhost:6379',
  CREDENTIALS_ENCRYPTION_KEY: 'demo-snapshot-key-demo-snapshot-key-0000',
  STORAGE_DRIVER: 'local',
  ADMIN_EMAIL: DEMO_ACCOUNT.email,
  ADMIN_PASSWORD: DEMO_ACCOUNT.password,
  WORKSPACE_NAME: DEMO_ACCOUNT.workspaceName,
};

const run = (script: string, extra: Record<string, string> = {}) =>
  new Promise<void>((done, fail) => {
    const child = spawn('pnpm', ['exec', 'tsx', script], {
      cwd: apiRoot,
      env: { ...env, ...extra },
      stdio: 'inherit',
    });

    child.on('exit', (code) =>
      code === 0 ? done() : fail(new Error(`${script} exited with ${code}`)),
    );
  });

try {
  await run('src/db/migrate.ts');
  await run('src/db/bootstrap.ts');

  const {
    rows: [workspace],
  } = await database.query<{ id: string }>(
    'select id from organization where name = $1',
    [DEMO_ACCOUNT.workspaceName],
  );

  if (workspace === undefined) throw new Error('Bootstrap made no workspace');

  await run('src/db/seed.ts', { WORKSPACE_ID: workspace.id });
  await rebrand(database);
  const archive = await database.dumpDataDir('gzip');

  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, Buffer.from(await archive.arrayBuffer()));
  console.log(`Demo snapshot → ${outFile} (${archive.size} bytes)`);
} finally {
  await server.stop();
  await database.close();
}
