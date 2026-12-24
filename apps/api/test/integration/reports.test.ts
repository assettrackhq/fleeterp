import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { update } from '#/metadata/recordMutationService';
import { list } from '#/metadata/recordService';
import { listReports, runReport } from '#/modules/report/registry';
import { postReceive } from '#/modules/sim-card/receivePosting';
import {
  makeAsset,
  makeAssetName,
  makeCustomer,
  makeProvider,
  makeReceiveBatch,
  makeSimType,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('reports', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let fittedSimId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);

    const provider = await makeProvider(context, { name: 'Digicel' });
    const simType = await makeSimType(context, {
      name: '50MB Tracking',
      providerId: String(provider.id),
    });
    const customer = await makeCustomer(context, {
      businessName: 'Coral Sea Logistics Ltd',
    });
    const assetName = await makeAssetName(context, { name: 'Atrack AL300' });
    const asset = await makeAsset(context, {
      customerId: String(customer.id),
      assetNameId: String(assetName.id),
      vehicleRefName: 'BHI 830',
      status: 'installed',
      installedAt: '2026-06-22',
    });

    const batch = await makeReceiveBatch(context, {
      providerId: String(provider.id),
      simTypeId: String(simType.id),
      batchQty: 3,
    });

    await postReceive(context, String(batch.id));

    const { records } = await list(workspaceId, {
      objectName: 'sim-cards',
      filters: [],
      sorts: [{ fieldName: 'serialNumber', direction: 'asc' }],
      limit: 50,
    });

    fittedSimId = String(records[0]?.id);

    await update(context, {
      objectName: 'sim-cards',
      recordId: fittedSimId,
      values: { assetId: String(asset.id), status: 'active' },
    });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const run = (query: Partial<Parameters<typeof runReport>[1]> = {}) =>
    runReport(context, {
      reportName: 'sim-cards-on-assets',
      limit: 50,
      ...query,
    });

  it('lists the reports the sidebar shows', () => {
    expect(
      listReports(context.permissions).map((report) => report.name),
    ).toContain('sim-cards-on-assets');
  });

  it('describes its columns with real field metadata', async () => {
    const page = await run();
    const status = page.fields.find((field) => field.name === 'status');
    const iccid = page.fields.find((field) => field.name === 'iccid');

    expect(status?.type).toBe('SELECT');
    expect(iccid).toMatchObject({ label: 'ICCID', type: 'TEXT' });
    expect(page.fields.map((field) => field.name)).not.toContain('imei');
    // Borrowed from the SIM card object, so the report cannot drift from it.
    expect(status?.options?.map((option) => option.value)).toEqual([
      'blank',
      'active',
      'deactivate',
    ]);
    expect(page.fields.every((field) => field.isReadOnly)).toBe(true);
    expect(page.fields.map((field) => field.name)).toContain('customerName');
  });

  it('joins the fitted SIM to its asset and customer', async () => {
    const page = await run();
    const fitted = page.rows.find((row) => row.vehicleRefName === 'BHI 830');

    expect(fitted).toMatchObject({
      customerName: 'Coral Sea Logistics Ltd',
      assetNameName: 'Atrack AL300',
      providerName: 'Digicel',
      simTypeName: '50MB Tracking',
      iccid: expect.stringMatching(/^89675031\d{11}$/),
      assetStatus: 'installed',
    });
  });

  it('leaves unfitted stock with no asset — the point of the report', async () => {
    const page = await run();
    const unfitted = page.rows.filter((row) => row.vehicleRefName === null);

    expect(unfitted).toHaveLength(2);
    expect(unfitted[0]?.customerName).toBeNull();
  });

  it('sends dates as strings, the way a record read does', async () => {
    const page = await run();
    const fitted = page.rows.find((row) => row.vehicleRefName === 'BHI 830');

    // A DATE field is a calendar day; an instant would render as a dash on the
    // client, which is how this was caught.
    expect(fitted?.installedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('filters by status', async () => {
    const page = await run({ status: 'blank' });

    expect(page.rows).toHaveLength(2);
    expect(page.rows.every((row) => row.status === 'blank')).toBe(true);
  });

  it('searches the vehicle reference as well as the SIM', async () => {
    expect((await run({ search: 'BHI' })).rows).toHaveLength(1);
    expect((await run({ search: 'nothing-matches' })).rows).toHaveLength(0);
  });

  it('pages with a cursor', async () => {
    const first = await run({ limit: 2 });

    expect(first.rows).toHaveLength(2);
    expect(first.nextCursor).not.toBeNull();

    const second = await run({ limit: 2, cursor: first.nextCursor ?? '' });

    expect(second.rows).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
  });

  it('shows no rows from another workspace', async () => {
    const otherWorkspaceId = await createTestWorkspace();

    expect(
      (
        await runReport(writeContextFor(otherWorkspaceId), {
          reportName: 'sim-cards-on-assets',
          limit: 50,
        })
      ).rows,
    ).toHaveLength(0);

    await dropTestWorkspace(otherWorkspaceId);
  });
});
