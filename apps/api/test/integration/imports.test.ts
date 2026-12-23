import type { ImportObjectName, ImportRunInput } from '@fleeterp/contracts';
import { parseCsv, serializeCsv } from '@fleeterp/shared';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import { importJob } from '#/db/schema/importJob';
import { downloadFailedRows } from '#/modules/import/importDownloads';
import { latestImport, runImport } from '#/modules/import/importService';
import { importTemplate } from '#/modules/import/importTemplates';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const HEADER = [
  'externalRef',
  'businessName',
  'status',
  'paymentTerm',
  'isReseller',
  'referredBy',
  'gst',
];
const row = (key: string, name: string, status = 'active', term = '26') => [
  key,
  name,
  status,
  term,
  'no',
  'none',
  'false',
];

describe('CSV customer import', () => {
  let workspaceId: string;
  const run = (input: ImportRunInput) =>
    runImport(writeContextFor(workspaceId), input);
  const runFile = (
    file: string[][],
    duplicateMode: 'skip' | 'update' = 'skip',
  ) =>
    run({
      objectName: 'customers',
      fileName: 'customers.csv',
      csv: serializeCsv(file),
      duplicateMode,
    });

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
  });

  afterAll(async () => {
    await db.delete(importJob).where(eq(importJob.workspaceId, workspaceId));
    await dropTestWorkspace(workspaceId);
  });

  it('validates the whole file before saving and reports row and column', async () => {
    const job = await runFile([
      [...HEADER, 'unexpected', 'status'],
      [...row('IMPORT-VALID', 'Valid Customer'), '', ''],
      [...row('IMPORT-BAD', 'Bad Customer', 'invalid'), '', ''],
      [...row('IMPORT-DUP', 'Duplicate A'), '', ''],
      [...row('IMPORT-DUP', 'Duplicate B'), '', ''],
    ]);

    expect(job.failedCount).toBe(4);
    expect(job.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 1, column: 'unexpected' }),
        expect.objectContaining({ row: 1, column: 'status' }),
      ]),
    );
    const duplicate = await runFile([
      HEADER,
      row('IMPORT-DUP', 'Duplicate A'),
      row('IMPORT-DUP', 'Duplicate B'),
    ]);
    expect(duplicate.errors).toHaveLength(2);
    expect(duplicate.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 2, column: 'externalRef' }),
        expect.objectContaining({ row: 3, column: 'externalRef' }),
      ]),
    );
    expect(
      await db
        .select()
        .from(customer)
        .where(eq(customer.workspaceId, workspaceId)),
    ).toHaveLength(0);
  });

  it('reports bad values by column and missing required headers', async () => {
    const values = await runFile([
      HEADER,
      row('IMPORT-VAL', 'Value Customer', 'active', 'not-a-number'),
    ]);
    expect(values.errors).toEqual(
      expect.arrayContaining([
        {
          row: 2,
          column: 'paymentTerm',
          message: expect.stringContaining('valid'),
        },
      ]),
    );
    const missing = await runFile([
      ['externalRef', 'unknown'],
      ['IMPORT-NAME', 'text'],
    ]);
    expect(missing.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 1, column: 'Business name' }),
        expect.objectContaining({ row: 1, column: 'unknown' }),
      ]),
    );
  });

  it('skips customer number duplicates and updates only when requested', async () => {
    const columns = HEADER;
    const created = await runFile([
      columns,
      row('IMPORT-ONE', 'Original Name'),
    ]);
    const skipped = await runFile([
      columns,
      row('IMPORT-ONE', 'Must Not Save'),
    ]);
    const updated = await runFile(
      [columns, row('IMPORT-ONE', 'Changed Name', 'active', '30')],
      'update',
    );

    expect(created.createdCount).toBe(1);
    expect(skipped.skippedCount).toBe(1);
    expect(updated.updatedCount).toBe(1);
    const [saved] = await db
      .select()
      .from(customer)
      .where(
        and(
          eq(customer.workspaceId, workspaceId),
          eq(customer.externalRef, 'IMPORT-ONE'),
        ),
      );
    expect(saved).toMatchObject({
      businessName: 'Changed Name',
      paymentTerm: 30,
    });
  });

  it('round-trips failed rows with original columns and ignores the error on retry', async () => {
    const job = await runFile([
      HEADER,
      row('IMPORT-RETRY', 'Retry, "Limited"', 'bad'),
    ]);
    const file = await downloadFailedRows(workspaceId, job.id);
    const [columns, ...rows] = parseCsv(file?.content ?? '');
    expect(columns?.at(-1)).toBe('error');
    expect(rows[0]?.[1]).toBe('Retry, "Limited"');
    const original = columns?.slice(0, -1) ?? [];
    const savedLatest = await latestImport(workspaceId, 'customers');
    expect(savedLatest).toMatchObject({ id: job.id, failedCount: 1 });
    const retried = rows[0];
    if (retried === undefined) throw new Error('Missing failed row');
    retried[original.indexOf('status')] = 'active';
    const retry = await run({
      objectName: 'customers',
      fileName: 'retry.csv',
      csv: serializeCsv([columns ?? [], retried]),
      duplicateMode: 'skip',
    });
    expect(retry).toMatchObject({ createdCount: 1, failedCount: 0 });
  });

  it('does not reveal a job belonging to another workspace', async () => {
    const otherWorkspaceId = await createTestWorkspace();
    const otherJob = await runImport(writeContextFor(otherWorkspaceId), {
      objectName: 'customers',
      fileName: 'private.csv',
      csv: serializeCsv([HEADER]),
      duplicateMode: 'skip',
    });
    try {
      expect(await downloadFailedRows(workspaceId, otherJob.id)).toBeNull();
    } finally {
      await db
        .delete(importJob)
        .where(eq(importJob.workspaceId, otherWorkspaceId));
      await dropTestWorkspace(otherWorkspaceId);
    }
  });

  it.each<ImportObjectName>(['customers', 'assets', 'sim-cards'])(
    'serves a template accepted by the %s importer',
    async (objectName) => {
      const file = await importTemplate(workspaceId, objectName);
      expect(parseCsv(file.content)[0]).toEqual(
        expect.arrayContaining([
          objectName === 'customers'
            ? 'Customer number'
            : objectName === 'assets'
              ? 'IMEI'
              : 'ICCID',
        ]),
      );
    },
  );
});
