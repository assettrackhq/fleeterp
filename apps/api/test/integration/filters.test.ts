import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { list } from '#/metadata/recordService';
import { makeAsset, makeAssetName, makeCustomer } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

/**
 * Sets the exact instant a row was installed at.
 *
 * A DATE field takes `YYYY-MM-DD` over the wire, so the API cannot write a time
 * of day — but the column holds one, and rows imported from the legacy system
 * do. That is precisely what a day-bounded filter has to cope with, so the
 * fixture writes the instant directly.
 */
const setInstalledAt = async (assetId: string, iso: string): Promise<void> => {
  await db
    .update(asset)
    .set({ installedAt: new Date(iso) })
    .where(eq(asset.id, assetId));
};

describe('filters', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let customerId: string;

  const listAssets = (filters: Parameters<typeof list>[1]['filters']) =>
    list(workspaceId, {
      objectName: 'assets',
      filters,
      sorts: [],
      limit: 200,
    });

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);

    const customer = await makeCustomer(context);
    customerId = String(customer.id);

    const model = await makeAssetName(context, { name: 'Atrack AL300' });
    const otherModel = await makeAssetName(context, { name: 'Queclink GV75' });

    // Three installs, on three separate days, so a date filter has an inside
    // and an outside rather than only an inside.
    const first = await makeAsset(context, {
      customerId,
      assetNameId: String(model.id),
      vehicleRefName: 'BAA 001',
    });
    const second = await makeAsset(context, {
      customerId,
      assetNameId: String(model.id),
      vehicleRefName: 'BAA 002',
    });
    const third = await makeAsset(context, {
      customerId,
      assetNameId: String(otherModel.id),
      vehicleRefName: 'BAA 003',
      status: 'disposed',
    });

    await setInstalledAt(String(first.id), '2026-01-10T06:00:00.000Z');
    await setInstalledAt(String(second.id), '2026-03-15T23:30:00.000Z');
    await setInstalledAt(String(third.id), '2026-06-01T00:10:00.000Z');
    await db
      .update(asset)
      .set({ warrantyEndDate: new Date() })
      .where(eq(asset.id, String(first.id)));
    await db
      .update(asset)
      .set({
        warrantyEndDate: new Date(Date.now() + 30 * 86_400_000),
      })
      .where(eq(asset.id, String(second.id)));
    await db
      .update(asset)
      .set({
        warrantyEndDate: new Date(Date.now() + 91 * 86_400_000),
      })
      .where(eq(asset.id, String(third.id)));
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  it('matches a whole day for `is` on a DATE field', async () => {
    const page = await listAssets([
      {
        id: 'installed-on',
        fieldName: 'installedAt',
        operator: 'is',
        value: '2026-03-15',
      },
    ]);

    // The row is stored at 23:30 UTC. A filter that compared against midnight
    // would miss it, which is the bug this asserts against.
    expect(page.records.map((row) => row.vehicleRefName)).toEqual(['BAA 002']);
  });

  it('includes both ends of a `between` range', async () => {
    const page = await listAssets([
      {
        id: 'installed-between',
        fieldName: 'installedAt',
        operator: 'between',
        value: ['2026-01-10', '2026-03-15'],
      },
    ]);

    expect(page.records.map((row) => row.vehicleRefName).sort()).toEqual([
      'BAA 001',
      'BAA 002',
    ]);
  });

  it('treats `gt` on a date as "after that whole day"', async () => {
    const page = await listAssets([
      {
        id: 'installed-after',
        fieldName: 'installedAt',
        operator: 'gt',
        value: '2026-03-15',
      },
    ]);

    expect(page.records.map((row) => row.vehicleRefName)).toEqual(['BAA 003']);
  });

  it('filters a relation by id', async () => {
    const page = await listAssets([
      {
        id: 'by-customer',
        fieldName: 'customerId',
        operator: 'isAnyOf',
        value: [customerId],
      },
    ]);

    expect(page.records).toHaveLength(3);
  });

  it('filters a select by a list of values', async () => {
    const page = await listAssets([
      {
        id: 'by-status',
        fieldName: 'status',
        operator: 'isAnyOf',
        value: ['disposed'],
      },
    ]);

    expect(page.records.map((row) => row.vehicleRefName)).toEqual(['BAA 003']);
  });

  it('rejects a `between` with one bound', async () => {
    await expect(
      listAssets([
        {
          id: 'half-range',
          fieldName: 'installedAt',
          operator: 'between',
          value: ['2026-01-10'],
        },
      ]),
    ).rejects.toThrow(/two bounds/i);
  });

  it('filters warranties ending today through 90 days from now', async () => {
    const page = await listAssets([
      {
        id: 'warranty-ending-soon',
        fieldName: 'warrantyEndDate',
        operator: 'inNextDays',
        value: 90,
      },
    ]);

    expect(page.records.map((row) => row.vehicleRefName).sort()).toEqual([
      'BAA 001',
      'BAA 002',
    ]);
  });

  it('rejects a negative relative date window', async () => {
    await expect(
      listAssets([
        {
          id: 'invalid-warranty-window',
          fieldName: 'warrantyEndDate',
          operator: 'inNextDays',
          value: -1,
        },
      ]),
    ).rejects.toThrow(/non-negative whole number/);
  });

  it('searches only the fields marked searchable', async () => {
    const page = await list(workspaceId, {
      objectName: 'assets',
      filters: [],
      sorts: [],
      search: 'BAA 002',
      limit: 200,
    });

    expect(page.records.map((row) => row.vehicleRefName)).toEqual(['BAA 002']);
  });

  it('resolves a relation to a chip a list can render', async () => {
    const page = await listAssets([]);
    const [first] = page.records;

    expect(first?.customerId).toMatchObject({
      id: customerId,
      label: 'Test Customer Ltd',
    });
  });
});
