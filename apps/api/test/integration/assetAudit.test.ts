import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getReport, listReports, runReport } from '#/modules/report/registry';
import {
  makeAsset,
  makeAssetName,
  makeCustomer,
  makeDivision,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const REPORTS = ['asset-audit-standard', 'asset-audit-detail'] as const;

describe('asset audit report', () => {
  let workspaceId: string;
  let auditedCustomerId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    const context = writeContextFor(workspaceId);

    const [assetName, audited, other] = await Promise.all([
      makeAssetName(context, { name: 'Atrack AL300' }),
      makeCustomer(context, { businessName: 'Coral Sea Logistics Ltd' }),
      makeCustomer(context, { businessName: 'Western Haulage Ltd' }),
    ]);

    auditedCustomerId = String(audited.id);

    const division = await makeDivision(context, {
      name: 'Lae Depot',
      customerId: auditedCustomerId,
    });

    // Three on the audited customer, so a page boundary lands inside a run of
    // rows that share the sort value.
    for (const [index, vehicle] of [
      'BHI 830',
      'CBA 114',
      'LAG 902',
    ].entries()) {
      await makeAsset(context, {
        assetNameId: String(assetName.id),
        customerId: auditedCustomerId,
        customerDivisionId: String(division.id),
        vehicleRefName: vehicle,
        serialNumber: `002B00087${String(index)}`,
        imei: `35674108134500${String(index)}`,
        simCardIccid: `896750310007152215${String(index)}`,
        status: index === 2 ? 'disposed' : 'installed',
        installedAt: '2026-06-22',
      });
    }

    await makeAsset(context, {
      assetNameId: String(assetName.id),
      customerId: String(other.id),
      vehicleRefName: 'POM 447',
    });

    // Nothing says a device is installed for anyone: stock, or a record whose
    // customer was never filled in. It has to stay reachable.
    await makeAsset(context, {
      assetNameId: String(assetName.id),
      vehicleRefName: 'Unassigned unit',
    });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const run = (
    reportName: string,
    query: Partial<Parameters<typeof runReport>[1]> = {},
  ) =>
    runReport(writeContextFor(workspaceId), {
      reportName,
      limit: 50,
      ...query,
    });

  it('lists both layouts', () => {
    const names = listReports(new Set()).map((report) => report.name);

    expect(names).toEqual(expect.arrayContaining([...REPORTS]));
  });

  it('is read one customer at a time', () => {
    for (const name of REPORTS) {
      expect(getReport(name).scope).toEqual({
        object: 'customers',
        label: 'Customer',
      });
    }
  });

  // The columns a report declares and the columns its query selects are two
  // lists that have to agree: a column missing from the select renders as an
  // empty column rather than an error.
  it('returns a value for every column it declares', async () => {
    for (const name of REPORTS) {
      const page = await run(name);

      for (const field of page.fields) {
        expect(Object.keys(page.rows[0] ?? {})).toContain(field.name);
      }
    }
  });

  it('names the customer, the division and the device model', async () => {
    const page = await run('asset-audit-standard', {
      scopeId: auditedCustomerId,
    });

    expect(page.rows[0]).toMatchObject({
      customerName: 'Coral Sea Logistics Ltd',
      divisionName: 'Lae Depot',
      assetNameName: 'Atrack AL300',
      installedAt: '2026-06-22',
    });
  });

  it('narrows to the customer being audited', async () => {
    const scoped = await run('asset-audit-standard', {
      scopeId: auditedCustomerId,
    });

    expect(scoped.rows).toHaveLength(3);
    expect(
      scoped.rows.every(
        (row) => row.customerName === 'Coral Sea Logistics Ltd',
      ),
    ).toBe(true);
  });

  it('keeps the devices nobody is billed for in the unscoped listing', async () => {
    const page = await run('asset-audit-standard');

    expect(page.rows).toHaveLength(5);
    expect(page.rows.filter((row) => row.customerName === null)).toHaveLength(
      1,
    );
  });

  it('filters by asset status', async () => {
    const page = await run('asset-audit-standard', { status: 'disposed' });

    expect(page.rows).toHaveLength(1);
    expect(page.rows[0]?.vehicleRefName).toBe('LAG 902');
  });

  it('searches the customer as well as the device', async () => {
    expect(
      (await run('asset-audit-standard', { search: 'BHI' })).rows,
    ).toHaveLength(1);
    expect(
      (await run('asset-audit-standard', { search: 'Western' })).rows,
    ).toHaveLength(1);
  });

  it('adds the office facts in the detail layout only', async () => {
    const standard = await run('asset-audit-standard');
    const detail = await run('asset-audit-detail');

    const columns = (fields: { name: string }[]) =>
      fields.map((field) => field.name);

    expect(columns(standard.fields)).not.toContain('providerName');
    expect(columns(detail.fields)).toEqual(
      expect.arrayContaining([
        'providerName',
        'locationName',
        'simCardIccid',
        'mobileNo',
        'lastServiceAt',
      ]),
    );
    expect(detail.fields.find((field) => field.name === 'imei')).toMatchObject({
      label: 'Asset IMEI',
    });
    expect(
      detail.fields.find((field) => field.name === 'simCardIccid'),
    ).toMatchObject({ label: 'SIM card ICCID' });

    const scoped = await run('asset-audit-detail', {
      scopeId: auditedCustomerId,
    });
    for (const row of scoped.rows) {
      expect(row.imei).toHaveLength(15);
      expect(row.simCardIccid).toHaveLength(19);
    }
  });

  // Ordered by customer, so every page but the last ends inside a run of rows
  // sharing one name — and the last customer is null.
  it('walks every row across pages', async () => {
    const seen: unknown[] = [];
    let cursor: string | undefined;

    do {
      const page = await run('asset-audit-standard', { limit: 2, cursor });

      seen.push(...page.rows.map((row) => row.recordNumber));
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);

    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
  });

  it('shows no rows from another workspace', async () => {
    const otherWorkspaceId = await createTestWorkspace();

    expect(
      (
        await runReport(writeContextFor(otherWorkspaceId), {
          reportName: 'asset-audit-standard',
          limit: 50,
        })
      ).rows,
    ).toHaveLength(0);

    await dropTestWorkspace(otherWorkspaceId);
  });
});
