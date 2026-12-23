import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { browserTest } from './settings';

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
const outputDirectory = fileURLToPath(
  new URL('../test-results', import.meta.url),
);

type Sql = ReturnType<typeof postgres>;

const runApiScript = (
  script: string | string[],
  extraEnv: NodeJS.ProcessEnv = {},
) => {
  execFileSync(
    'pnpm',
    [
      '--filter',
      '@fleeterp/api',
      ...(Array.isArray(script) ? script : [script]),
    ],
    {
      cwd: repositoryRoot,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: browserTest.databaseUrl,
        BETTER_AUTH_SECRET: 'browser-test-auth-secret-at-least-32-characters',
        BETTER_AUTH_URL: browserTest.apiOrigin,
        WEB_ORIGIN: browserTest.webOrigin,
        REDIS_URL: process.env.E2E_REDIS_URL ?? 'redis://127.0.0.1:6379',
        CREDENTIALS_ENCRYPTION_KEY:
          'browser-test-encryption-key-at-least-32-characters',
        ...extraEnv,
      },
      stdio: 'inherit',
    },
  );
};

const recreateDatabase = async (maintenance: Sql, databaseName: string) => {
  if (
    !/^[a-zA-Z0-9_]+$/.test(databaseName) ||
    !databaseName.endsWith('_test')
  ) {
    throw new Error(
      'E2E_DATABASE_URL must name a simple database ending in _test',
    );
  }

  await maintenance.unsafe(
    `drop database if exists "${databaseName}" with (force)`,
  );
  await maintenance.unsafe(`create database "${databaseName}"`);
};

const loadFixtures = async (client: Sql) => {
  const [workspace] = await client<{ id: string }[]>`
    select id from organization where slug = ${browserTest.workspaceSlug}
  `;

  if (workspace === undefined)
    throw new Error('Browser workspace was not created');

  runApiScript('db:seed', {
    WORKSPACE_ID: workspace.id,
    SEED_CUSTOMERS: '250',
    SEED_JOB_FORMS: '180',
  });

  const [form] = await client<
    { assetId: string; id: string; recordNumber: string }[]
  >`
    select
      job_form.id,
      job_form.record_number as "recordNumber",
      coalesce(job_form.old_asset_id, job_form.new_asset_id) as "assetId"
    from job_form
    join task_type on task_type.id = job_form.task_type_id
    where job_form.workspace_id = ${workspace.id}
      and job_form.status = 'programmed'
      and task_type.name = 'Service Check'
      and coalesce(job_form.old_asset_id, job_form.new_asset_id) is not null
    order by job_form.record_number
    limit 1
  `;
  const [customer] = await client<{ businessName: string }[]>`
    select business_name as "businessName"
    from customer
    where workspace_id = ${workspace.id}
      and status = 'active'
      and deleted_at is null
    order by record_number
    offset 75
    limit 1
  `;

  if (form === undefined || customer === undefined) {
    throw new Error('Seeded browser-test fixtures are incomplete');
  }

  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(
    `${outputDirectory}/fixtures.json`,
    JSON.stringify({ ...form, customerName: customer.businessName }),
  );
};

/** Recreates only the guarded E2E database, then seeds the real application. */
const setup = async (): Promise<void> => {
  const databaseUrl = new URL(browserTest.databaseUrl);
  const databaseName = decodeURIComponent(databaseUrl.pathname.slice(1));

  const maintenance = postgres(new URL('/postgres', databaseUrl).toString(), {
    max: 1,
  });

  try {
    await recreateDatabase(maintenance, databaseName);
  } finally {
    await maintenance.end();
  }

  runApiScript('db:migrate');
  runApiScript('db:bootstrap', {
    ADMIN_EMAIL: browserTest.adminEmail,
    ADMIN_PASSWORD: browserTest.adminPassword,
    WORKSPACE_NAME: browserTest.workspaceName,
  });

  runApiScript(['exec', 'tsx', 'test/browserAuthenticator.ts'], {
    ADMIN_EMAIL: browserTest.adminEmail,
    ADMIN_PASSWORD: browserTest.adminPassword,
  });

  const client = postgres(browserTest.databaseUrl, { max: 1 });

  try {
    await loadFixtures(client);
  } finally {
    await client.end();
  }
};

export default setup;
