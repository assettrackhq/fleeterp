import { and, asc, eq, gt, isNull, or, type SQL, sql } from 'drizzle-orm';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { customer } from '#/db/schema/customer';
import {
  assetName,
  simCardProvider,
  simCardType,
} from '#/db/schema/masterData';
import { simCard } from '#/db/schema/simCard';
import { keysetPage } from '#/metadata/cursor';
import type { ReportDefinition } from './registry';

/**
 * SIM cards on assets — which SIM is fitted to which device, and which stock is
 * not accounted for.
 *
 * The legacy version of this screen matches ICCID strings in IMEI-labelled
 * storage against a free-text asset property, so one typo silently orphans a SIM.
 * Here the join is `sim_card.asset_id`, a real foreign key, so an unmatched row
 * means the SIM is genuinely unfitted rather than mistyped. That distinction is
 * the report's whole value.
 */
export const simCardOnAssetReport: ReportDefinition = {
  name: 'sim-cards-on-assets',
  label: 'SIM cards on assets',
  description:
    'Every SIM with the device it is fitted to. Rows with no asset are stock in the field with nothing recorded against them.',
  icon: 'Radio',
  statusColumn: 'status',
  columns: [
    { object: 'sim-cards', field: 'status' },
    { object: 'sim-cards', field: 'iccid' },
    { object: 'sim-cards', field: 'msisdn' },
    {
      object: 'sim-card-providers',
      field: 'name',
      as: 'providerName',
      label: 'Provider',
    },
    {
      object: 'sim-card-types',
      field: 'name',
      as: 'simTypeName',
      label: 'SIM type',
    },
    { object: 'sim-cards', field: 'price' },
    { object: 'sim-cards', field: 'activatedAt' },
    { object: 'sim-cards', field: 'deactivatedAt' },
    { object: 'assets', field: 'vehicleRefName', as: 'vehicleRefName' },
    {
      object: 'asset-names',
      field: 'name',
      as: 'assetNameName',
      label: 'Asset name',
    },
    {
      object: 'customers',
      field: 'businessName',
      as: 'customerName',
      label: 'Customer',
    },
    { object: 'assets', field: 'installedAt', as: 'installedAt' },
    {
      object: 'assets',
      field: 'status',
      as: 'assetStatus',
      label: 'Asset status',
    },
  ],
  run: async (workspaceId, query) => {
    const conditions: SQL[] = [
      eq(simCard.workspaceId, workspaceId),
      isNull(simCard.deletedAt),
    ];

    if (query.status !== undefined && query.status !== '') {
      conditions.push(eq(simCard.status, query.status as 'blank'));
    }

    if (query.search !== undefined && query.search !== '') {
      const pattern = `%${query.search}%`;
      const match = or(
        sql`${simCard.iccid} ilike ${pattern}`,
        sql`${simCard.msisdn} ilike ${pattern}`,
        sql`${simCard.serialNumber} ilike ${pattern}`,
        sql`${asset.vehicleRefName} ilike ${pattern}`,
      );

      if (match !== undefined) conditions.push(match);
    }

    // Keyset on the SIM's own id: the report has no natural order beyond its
    // rows, and an offset over 16,000 SIMs shifts whenever one is activated.
    if (query.cursor !== undefined) {
      conditions.push(gt(simCard.id, query.cursor));
    }

    const rows = await db
      .select({
        status: simCard.status,
        iccid: simCard.iccid,
        msisdn: simCard.msisdn,
        providerName: simCardProvider.name,
        simTypeName: simCardType.name,
        price: simCard.price,
        activatedAt: simCard.activatedAt,
        deactivatedAt: simCard.deactivatedAt,
        vehicleRefName: asset.vehicleRefName,
        assetNameName: assetName.name,
        customerName: customer.businessName,
        installedAt: asset.installedAt,
        assetStatus: asset.status,
        id: simCard.id,
      })
      .from(simCard)
      .leftJoin(
        asset,
        and(eq(asset.id, simCard.assetId), isNull(asset.deletedAt)),
      )
      .leftJoin(assetName, eq(assetName.id, asset.assetNameId))
      .leftJoin(customer, eq(customer.id, asset.customerId))
      .leftJoin(simCardProvider, eq(simCardProvider.id, simCard.providerId))
      .leftJoin(simCardType, eq(simCardType.id, simCard.simTypeId))
      .where(and(...conditions))
      .orderBy(asc(simCard.id))
      .limit(query.limit + 1);

    return keysetPage(rows, query.limit, (last) => last.id);
  },
};
