import { and, eq, isNull, or, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { customer, customerDivision } from '#/db/schema/customer';
import {
  assetLocation,
  assetName,
  assetType,
  simCardProvider,
} from '#/db/schema/masterData';
import {
  afterCursor,
  cursorOrder,
  decodeCursor,
  encodeCursor,
  keysetPage,
} from '#/metadata/cursor';
import { ASSET_STATUSES } from '#/modules/asset/assetStatus';
import type { ReportDefinition } from './registry';
import type { ReportColumn } from './reportColumns';

/**
 * The asset audit: what we have installed for one customer, as a listing that
 * customer can be asked to confirm.
 *
 * The legacy system ships it in two layouts — `report.asset.audit.standard` and
 * `report.asset.audit.detail`, the same rows through a `{report_layout}`
 * parameter — and prints or e-mails the standard one per customer. Neither
 * screen was reachable under the audit account, so the columns
 * below are the observed asset list, split at the line where a listing stops
 * being something a customer can read: the standard layout is identity and
 * location, the detail layout adds the service and connectivity facts the
 * office needs.
 */
const IDENTITY_COLUMNS: ReportColumn[] = [
  {
    object: 'customers',
    field: 'businessName',
    as: 'customerName',
    label: 'Customer',
  },
  {
    object: 'customer-divisions',
    field: 'name',
    as: 'divisionName',
    label: 'Sub company',
  },
  { object: 'assets', field: 'status' },
  { object: 'assets', field: 'recordNumber' },
  { object: 'assets', field: 'vehicleRefName' },
  {
    object: 'asset-names',
    field: 'name',
    as: 'assetNameName',
    label: 'Asset name',
  },
  { object: 'assets', field: 'serialNumber' },
  { object: 'assets', field: 'imei' },
  { object: 'assets', field: 'installedAt' },
];

const DETAIL_COLUMNS: ReportColumn[] = [
  ...IDENTITY_COLUMNS,
  {
    object: 'asset-types',
    field: 'name',
    as: 'assetTypeName',
    label: 'Asset type',
  },
  {
    object: 'asset-locations',
    field: 'name',
    as: 'locationName',
    label: 'Asset location',
  },
  { object: 'assets', field: 'simCardIccid' },
  { object: 'assets', field: 'mobileNo' },
  {
    object: 'sim-card-providers',
    field: 'name',
    as: 'providerName',
    label: 'SIM provider',
  },
  { object: 'assets', field: 'lastServiceAt' },
  { object: 'assets', field: 'notes' },
];

const IDENTITY_SELECTION = {
  customerName: customer.businessName,
  divisionName: customerDivision.name,
  status: asset.status,
  recordNumber: asset.recordNumber,
  vehicleRefName: asset.vehicleRefName,
  assetNameName: assetName.name,
  serialNumber: asset.serialNumber,
  imei: asset.imei,
  installedAt: asset.installedAt,
  id: asset.id,
};

const DETAIL_SELECTION = {
  ...IDENTITY_SELECTION,
  assetTypeName: assetType.name,
  locationName: assetLocation.name,
  simCardIccid: asset.simCardIccid,
  mobileNo: asset.mobileNo,
  providerName: simCardProvider.name,
  lastServiceAt: asset.lastServiceAt,
  notes: asset.notes,
};

/**
 * Both layouts, one query. The rows are ordered by customer so the listing
 * reads as a fleet per customer even when it is run across all of them, and
 * the keyset is `(business name, asset id)` — the pair that ordering makes a
 * total order, which is the same boundary the record engine pages with.
 */
const runAssetAudit = async (
  workspaceId: string,
  query: {
    search?: string;
    status?: string;
    scopeId?: string;
    cursor?: string;
    limit: number;
  },
  selection: typeof IDENTITY_SELECTION | typeof DETAIL_SELECTION,
) => {
  const conditions: (SQL | undefined)[] = [
    eq(asset.workspaceId, workspaceId),
    isNull(asset.deletedAt),
  ];

  if (query.scopeId !== undefined) {
    conditions.push(eq(asset.customerId, query.scopeId));
  }

  if (query.status !== undefined && query.status !== '') {
    const status = z.enum(ASSET_STATUSES).parse(query.status);
    conditions.push(eq(asset.status, status));
  }

  if (query.search !== undefined && query.search !== '') {
    const pattern = `%${query.search}%`;

    conditions.push(
      or(
        sql`${asset.recordNumber} ilike ${pattern}`,
        sql`${asset.vehicleRefName} ilike ${pattern}`,
        sql`${asset.serialNumber} ilike ${pattern}`,
        sql`${asset.imei} ilike ${pattern}`,
        sql`${asset.simCardIccid} ilike ${pattern}`,
        sql`${customer.businessName} ilike ${pattern}`,
      ),
    );
  }

  if (query.cursor !== undefined) {
    conditions.push(
      afterCursor(customer.businessName, asset.id, decodeCursor(query.cursor)),
    );
  }

  const rows = await db
    .select(selection)
    .from(asset)
    .leftJoin(customer, eq(customer.id, asset.customerId))
    .leftJoin(
      customerDivision,
      eq(customerDivision.id, asset.customerDivisionId),
    )
    .leftJoin(assetName, eq(assetName.id, asset.assetNameId))
    .leftJoin(assetType, eq(assetType.id, asset.assetTypeId))
    .leftJoin(assetLocation, eq(assetLocation.id, asset.assetLocationId))
    .leftJoin(simCardProvider, eq(simCardProvider.id, asset.simProviderId))
    .where(and(...conditions))
    .orderBy(...cursorOrder(customer.businessName, asset.id))
    .limit(query.limit + 1);

  return keysetPage(rows, query.limit, (last) =>
    encodeCursor({ value: last.customerName ?? null, id: last.id }),
  );
};

export const assetAuditStandardReport: ReportDefinition = {
  name: 'asset-audit-standard',
  label: 'Asset audit',
  description:
    'One customer’s installed devices, in the form they are asked to confirm: what it is, what it is fitted to, and when it went in.',
  icon: 'ClipboardCheck',
  statusColumn: 'status',
  scope: { object: 'customers', label: 'Customer' },
  columns: IDENTITY_COLUMNS,
  run: (workspaceId, query) =>
    runAssetAudit(workspaceId, query, IDENTITY_SELECTION),
};

export const assetAuditDetailReport: ReportDefinition = {
  name: 'asset-audit-detail',
  label: 'Asset audit (detail)',
  description:
    'The same fleet with the facts the office answers questions from: type, location, SIM, mobile number, last service and notes.',
  icon: 'ClipboardList',
  statusColumn: 'status',
  scope: { object: 'customers', label: 'Customer' },
  columns: DETAIL_COLUMNS,
  run: (workspaceId, query) =>
    runAssetAudit(workspaceId, query, DETAIL_SELECTION),
};
