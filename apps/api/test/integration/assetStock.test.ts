import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assetLocation, assetType } from '#/db/schema/masterData';
import { create, update } from '#/metadata/recordMutationService';
import { deviceStockReport } from '#/modules/report/deviceStock';
import { listReports } from '#/modules/report/registry';
import {
  lookupId,
  makeAsset,
  makeAssetName,
  makeCustomer,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('asset stock rules', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let assetNameId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);
    assetNameId = String((await makeAssetName(context)).id);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const stockValues = async () => ({
    status: 'in_stock',
    assetNameId,
    assetTypeId: await lookupId(workspaceId, assetType, 'Standard Tracker'),
    assetLocationId: await lookupId(
      workspaceId,
      assetLocation,
      'Unassigned stock',
    ),
  });

  it('requires a storage location and no customer or vehicle', async () => {
    const values = await stockValues();
    const customerId = String((await makeCustomer(context)).id);

    await expect(
      create(context, {
        objectName: 'assets',
        values: { ...values, assetLocationId: null },
      }),
    ).rejects.toThrow(/storage location/i);
    await expect(
      create(context, {
        objectName: 'assets',
        values: { ...values, customerId },
      }),
    ).rejects.toThrow(/customer or vehicle/i);
    const division = await create(context, {
      objectName: 'customer-divisions',
      values: {
        name: 'Stock should not retain this division',
        customerId,
      },
    });
    await expect(
      create(context, {
        objectName: 'assets',
        values: { ...values, customerDivisionId: String(division.id) },
      }),
    ).rejects.toThrow(/customer or vehicle/i);
    await expect(
      create(context, {
        objectName: 'assets',
        values: { ...values, vehicleRefName: 'PNG 123' },
      }),
    ).rejects.toThrow(/customer or vehicle/i);
  });

  it('enforces the same invariant on updates', async () => {
    const asset = await makeAsset(context, await stockValues());

    await expect(
      update(context, {
        objectName: 'assets',
        recordId: String(asset.id),
        values: { assetLocationId: null },
      }),
    ).rejects.toThrow(/storage location/i);
    await expect(
      update(context, {
        objectName: 'assets',
        recordId: String(asset.id),
        values: { vehicleRefName: 'PNG 123' },
      }),
    ).rejects.toThrow(/customer or vehicle/i);
  });

  it('groups in-stock quantities by device model and location', async () => {
    const location = await create(context, {
      objectName: 'asset-locations',
      values: { name: 'Test stock depot' },
    });
    const model = await makeAssetName(context, {
      name: 'Device stock test model',
    });
    const modelId = String(model.id);
    const values = await stockValues();
    const shared = {
      ...values,
      assetNameId: modelId,
      assetLocationId: String(location.id),
    };
    await makeAsset(context, shared);
    await makeAsset(context, shared);
    await makeAsset(context, {
      ...shared,
      assetLocationId: values.assetLocationId,
    });

    const page = await deviceStockReport.run(workspaceId, {
      reportName: '',
      limit: 50,
    });
    expect(page.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          model: 'Device stock test model',
          quantity: 1,
        }),
        expect.objectContaining({
          location: 'Test stock depot',
          quantity: 2,
        }),
      ]),
    );
    expect(page.rows.every((row) => typeof row.location === 'string')).toBe(
      true,
    );
  });

  it('lists the device stock report for a reader with asset access', () => {
    expect(
      listReports(new Set(['report.read', 'assets:read'])).map(
        (report) => report.name,
      ),
    ).toContain('device-stock-by-model-and-location');
    expect(
      listReports(new Set(['report.read'])).map((report) => report.name),
    ).not.toContain('device-stock-by-model-and-location');
  });

  it('records purchase and warranty dates', async () => {
    const asset = await makeAsset(context, {
      ...(await stockValues()),
      purchaseDate: '2026-01-01',
      warrantyEndDate: '2027-01-01',
    });

    expect(asset).toMatchObject({
      purchaseDate: '2026-01-01',
      warrantyEndDate: '2027-01-01',
    });
  });
});
