import type { ImportObjectName } from '@fleeterp/contracts';
import { serializeCsv } from '@fleeterp/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { importJob } from '#/db/schema/importJob';
import { simCard } from '#/db/schema/simCard';
import { runImport } from '#/modules/import/importService';
import { makeAssetName, makeCustomer } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const permissions = ['assets', 'sim-cards', 'customers'].flatMap((name) =>
  ['read', 'create', 'update'].map((action) => `${name}.${action}`),
);

describe('CSV device, SIM and batch imports', () => {
  let workspaceId: string;
  const context = () => writeContextFor(workspaceId, permissions);
  const run = (
    objectName: ImportObjectName,
    columns: string[],
    rows: string[][],
    mode: 'skip' | 'update' = 'skip',
  ) =>
    runImport(context(), {
      objectName,
      fileName: `${objectName}.csv`,
      csv: serializeCsv([columns, ...rows]),
      duplicateMode: mode,
    });

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
  });

  afterAll(async () => {
    await db.delete(importJob).where(eq(importJob.workspaceId, workspaceId));
    await dropTestWorkspace(workspaceId);
  });

  it('resolves customer name, number and id and rejects ambiguous references', async () => {
    const first = await makeCustomer(context(), {
      externalRef: 'IMPORT-REF-1',
      businessName: 'First Ref',
    });
    const second = await makeCustomer(context(), {
      externalRef: 'IMPORT-REF-2',
      businessName: 'Second Ref',
    });
    await makeCustomer(context(), { businessName: 'Duplicate Name' });
    await makeCustomer(context(), { businessName: 'Duplicate Name' });
    await makeAssetName(context(), { name: 'Import Tracker' });
    const job = await runImport(context(), {
      objectName: 'assets',
      fileName: 'references.csv',
      csv: serializeCsv([
        [
          'imei',
          'serialNumber',
          'vehicleRefName',
          'assetTypeId',
          'assetNameId',
          'customerId',
        ],
        [
          '356741089900001',
          'SN-80-A',
          'Device A',
          'Standard Tracker',
          'Import Tracker',
          String(first.businessName),
        ],
        [
          '356741089900002',
          'SN-80-B',
          'Device B',
          'Standard Tracker',
          'Import Tracker',
          String(second.recordNumber),
        ],
        [
          '356741089900003',
          'SN-80-C',
          'Device C',
          'Standard Tracker',
          'Import Tracker',
          String(first.id),
        ],
        [
          '356741089900004',
          'SN-80-D',
          'Device D',
          'Standard Tracker',
          'Import Tracker',
          'Duplicate Name',
        ],
        [
          '356741089900005',
          'SN-80-E',
          'Device E',
          'Standard Tracker',
          'Import Tracker',
          'No Such Business',
        ],
      ]),
      duplicateMode: 'skip',
    });
    expect(job.createdCount).toBe(3);
    expect(job.failedCount).toBe(2);
    expect(job.errors).toEqual(
      expect.arrayContaining([
        { row: 5, column: 'customerId', message: 'Customer is ambiguous' },
        {
          row: 6,
          column: 'customerId',
          message: 'Customer does not match a record',
        },
      ]),
    );
    const devices = await db
      .select()
      .from(asset)
      .where(eq(asset.workspaceId, workspaceId));
    expect(
      devices.find((row) => row.vehicleRefName === 'Device C')?.customerId,
    ).toBe(first.id);
  });

  it('skips and updates device IMEI and SIM ICCID duplicates', async () => {
    await run(
      'assets',
      ['imei', 'serialNumber', 'vehicleRefName', 'assetTypeId', 'assetNameId'],
      [
        [
          '356741089900010',
          'SN-80-ORIGINAL',
          'Original Device',
          'Standard Tracker',
          'Import Tracker',
        ],
      ],
    );
    const result = await run(
      'assets',
      ['imei', 'serialNumber', 'vehicleRefName', 'assetTypeId', 'assetNameId'],
      [
        [
          '356741089900010',
          'SN-80-SKIP',
          'Skipped Device',
          'Standard Tracker',
          'Import Tracker',
        ],
      ],
    );
    expect(result.skippedCount).toBe(1);
    const updated = await run(
      'assets',
      ['imei', 'serialNumber', 'vehicleRefName', 'assetTypeId', 'assetNameId'],
      [
        [
          '356741089900010',
          'SN-80-CHANGED',
          'Updated Device',
          'Standard Tracker',
          'Import Tracker',
        ],
      ],
      'update',
    );
    expect(updated.updatedCount).toBe(1);
    const [device] = await db
      .select()
      .from(asset)
      .where(eq(asset.imei, '356741089900010'));
    expect(device?.vehicleRefName).toBe('Updated Device');
    expect(device?.serialNumber).toBe('SN-80-CHANGED');

    await run(
      'sim-cards',
      ['iccid', 'status', 'msisdn', 'serialNumber'],
      [['89675031000715229900', 'active', '67570000001', 'SIM-80-ORIGINAL']],
    );
    const skip = await run(
      'sim-cards',
      ['iccid', 'status', 'msisdn', 'serialNumber'],
      [['89675031000715229900', 'deactivate', '67570000002', 'SIM-80-SKIP']],
    );
    expect(skip.skippedCount).toBe(1);
    const update = await run(
      'sim-cards',
      ['iccid', 'status', 'msisdn', 'serialNumber'],
      [['89675031000715229900', 'deactivate', '67570000003', 'SIM-80-CHANGED']],
      'update',
    );
    expect(update.updatedCount).toBe(1);
    const [sim] = await db
      .select()
      .from(simCard)
      .where(eq(simCard.workspaceId, workspaceId));
    expect(sim).toMatchObject({ status: 'deactivate', msisdn: '67570000003' });
  });

  it('imports 5,000 SIM cards in one server-side job', async () => {
    const rows = Array.from({ length: 5_000 }, (_, index) => [
      `89675031000715${String(index).padStart(5, '0')}`,
      'active',
      `675${String(index).padStart(8, '0')}`,
      `BATCH-SERIAL-${index}`,
    ]);
    const started = performance.now();
    const job = await runImport(context(), {
      objectName: 'sim-cards',
      fileName: 'five-thousand.csv',
      csv: serializeCsv([
        ['iccid', 'status', 'msisdn', 'serialNumber'],
        ...rows,
      ]),
      duplicateMode: 'skip',
    });
    const elapsedMs = performance.now() - started;

    expect(elapsedMs).toBeLessThan(50_000);
    expect(job.errors).toEqual([]);
    expect(job.createdCount).toBe(5_000);
    expect(job.failedCount).toBe(0);
    expect(job.errors).toHaveLength(0);
    const [jobRow] = await db
      .select()
      .from(importJob)
      .where(eq(importJob.id, job.id));
    expect(jobRow?.results).toEqual([]);
  }, 60_000);
});
