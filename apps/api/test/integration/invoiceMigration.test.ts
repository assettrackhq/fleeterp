import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const configuredUrl = process.env.DATABASE_URL;
if (configuredUrl === undefined) throw new Error('DATABASE_URL is required');
const url = new URL(configuredUrl);
const adminUrl = new URL(configuredUrl);
adminUrl.pathname = '/postgres';
// This test owns a separate database for destructive migration fixtures.
// Derive it from the suite URL so equal suites in different worktrees differ.
const suffix = createHash('sha256')
  .update(configuredUrl)
  .digest('hex')
  .slice(0, 10);
url.pathname = `/fleeterp_${suffix}_invoice_migration_test`;
const name = url.pathname.slice(1);
const folder = fileURLToPath(
  new URL('../../src/db/migrations/', import.meta.url),
);
const journal = JSON.parse(
  readFileSync(`${folder}/meta/_journal.json`, 'utf8'),
) as { entries: { tag: string; when: number }[] };

let admin: ReturnType<typeof postgres>;
let sql: ReturnType<typeof postgres>;

const applyThrough = async (index: number) => {
  for (const entry of journal.entries.slice(0, index + 1)) {
    await sql.unsafe(readFileSync(`${folder}/${entry.tag}.sql`, 'utf8'));
  }
};

const markMigrated = async (index: number) => {
  await sql`
    insert into drizzle.__drizzle_migrations (hash, created_at)
    values ('legacy-test', ${journal.entries[index]?.when ?? 0})
  `;
};

describe('invoice source indexes', () => {
  beforeAll(async () => {
    admin = postgres(adminUrl.toString());
    await admin.unsafe(`drop database if exists "${name}" with (force)`);
    await admin.unsafe(`create database "${name}"`);
    sql = postgres(url.toString(), { onnotice: () => undefined });
  });

  beforeEach(async () => {
    await sql.unsafe('drop schema public cascade; create schema public');
    await applyThrough(29);
    await sql.unsafe(
      'create schema if not exists drizzle; ' +
        'create table if not exists drizzle.__drizzle_migrations ' +
        '(id serial primary key, hash text not null, created_at bigint)',
    );
  });

  afterAll(async () => {
    await sql.end();
    await admin.unsafe(`drop database if exists "${name}" with (force)`);
    await admin.end();
  }, 30_000);

  it('keeps pre-existing duplicates and reports instead of dropping them', async () => {
    const workspaceId = randomUUID();
    const [customer] = await sql.unsafe<{ id: string }[]>(`
      insert into customer (workspace_id, record_number, business_name)
      values ('${workspaceId}', 'C-1', 'Legacy customer') returning id
    `);
    const customerId = customer?.id;
    if (customerId === undefined) throw new Error('Missing test customer');
    await sql`insert into organization (id, name, slug) values
      (${workspaceId}, 'Legacy workspace', ${workspaceId})`;
    const quotationId = randomUUID();
    await sql`
      insert into quotation (
        id, workspace_id, record_number, customer_id,
        quote_date, billing_period_from, billing_period_to
      ) values (
        ${quotationId}, ${workspaceId}, 'QUO-SOURCE', ${customerId},
        now(), now(), now()
      )
    `;
    const jobFormId = randomUUID();
    const taskTypeId = randomUUID();
    await sql`
      insert into task_type (id, workspace_id, record_number, name, form_prefix)
      values (${taskTypeId}, ${workspaceId}, 'TASK-1', 'Service', 'S')
    `;
    await sql`
      insert into job_form (id, workspace_id, record_number, customer_id, task_type_id)
      values (${jobFormId}, ${workspaceId}, 'JOB-1', ${customerId}, ${taskTypeId})
    `;
    const [plan] = await sql.unsafe<{ id: string }[]>(`
      insert into subscription (workspace_id, record_number, name, customer_id, next_run_at, billing_day)
      values ('${workspaceId}', 'SUB-1', 'Tracking', '${customerId}', now(), 1) returning id
    `);
    const subscriptionId = plan?.id;
    if (subscriptionId === undefined) throw new Error('Missing subscription');

    const duplicate = async (
      recordNumber: string,
      source: 'quotation' | 'job-form' | 'subscription' | null = null,
      invoiceDate: string | null = null,
    ) => {
      await sql`
        insert into invoice (
          workspace_id, record_number, customer_id, quotation_id,
          job_form_id, subscription_id, invoice_date
        ) values (
          ${workspaceId}, ${recordNumber}, ${customerId},
          ${source === 'quotation' ? quotationId : null},
          ${source === 'job-form' ? jobFormId : null},
          ${source === 'subscription' ? subscriptionId : null},
          ${invoiceDate}
        )
      `;
    };

    // Each pair blocks one new index; manual invoices with NULL remain legal.
    // A failed migration must preserve every one of them.
    await duplicate('QUO-1', 'quotation');
    await duplicate('QUO-2', 'quotation');
    await duplicate('RUN-1', 'job-form');
    await duplicate('RUN-2', 'job-form');
    await duplicate('DAY-1', 'subscription', '2026-09-01');
    await duplicate('DAY-2', 'subscription', '2026-09-01');
    await duplicate('MANUAL-1');
    await duplicate('MANUAL-2');
    await markMigrated(29);

    await expect(
      migrate(drizzle(sql), { migrationsFolder: folder }),
    ).rejects.toMatchObject({ cause: { code: '23505' } });
    expect(await sql`select count(*)::text as count from invoice`).toEqual([
      { count: '8' },
    ]);

    await sql`delete from invoice where record_number = 'QUO-2'`;
    await expect(
      migrate(drizzle(sql), { migrationsFolder: folder }),
    ).rejects.toMatchObject({ cause: { code: '23505' } });
    expect(await sql`select count(*)::text as count from invoice`).toEqual([
      { count: '7' },
    ]);

    await sql`delete from invoice where record_number in ('RUN-2', 'DAY-2')`;
    await expect(
      migrate(drizzle(sql), { migrationsFolder: folder }),
    ).resolves.toBeUndefined();
    expect(await sql`select count(*)::text as count from invoice`).toEqual([
      { count: '5' },
    ]);

    for (const index of [
      'invoice_workspace_id_job_form_id_index',
      'invoice_workspace_id_quotation_id_index',
      'invoice_workspace_id_subscription_id_invoice_date_index',
    ]) {
      const [definition] = await sql.unsafe<{ definition: string }[]>(
        'select pg_get_indexdef($1::regclass) as definition',
        [index],
      );
      expect(definition?.definition).toContain('CREATE UNIQUE INDEX');
      expect(definition?.definition).toContain('WHERE (deleted_at IS NULL)');
    }
  });

  it('upgrades without the obsolete pre-0030 subscription index', async () => {
    await markMigrated(33);
    await sql.unsafe(
      'drop index if exists invoice_workspace_id_subscription_id_index',
    );

    await expect(
      migrate(drizzle(sql), { migrationsFolder: folder }),
    ).resolves.toBeUndefined();
  });
});
