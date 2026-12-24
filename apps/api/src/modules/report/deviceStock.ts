import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { assetLocation, assetName } from '#/db/schema/masterData';
import type { ReportDefinition } from './registry';

const searchLike = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;
const cursorSchema = z.tuple([z.string(), z.string()]);

/** Stock is counted by the two catalogue rows that physically identify its bin. */
export const deviceStockReport: ReportDefinition = {
  name: 'device-stock-by-model-and-location',
  label: 'Device stock by model and location',
  description:
    'How many in-stock devices are at each storage location, grouped by model.',
  icon: 'Warehouse',
  permission: 'assets:read',
  columns: [
    {
      object: 'asset-names',
      field: 'name',
      as: 'model',
      label: 'Device model',
    },
    {
      object: 'asset-locations',
      field: 'name',
      as: 'location',
      label: 'Storage location',
    },
    { computed: 'NUMBER', as: 'quantity', label: 'Devices in stock' },
  ],
  run: async (workspaceId, query) => {
    const cursor =
      query.cursor === undefined
        ? undefined
        : cursorSchema.parse(JSON.parse(query.cursor));
    const conditions = [
      eq(asset.workspaceId, workspaceId),
      eq(asset.status, 'in_stock'),
      isNull(asset.deletedAt),
      query.search === undefined || query.search === ''
        ? undefined
        : or(
            sql`${assetName.name} ilike ${searchLike(query.search)} escape '\\'`,
            sql`${assetLocation.name} ilike ${searchLike(query.search)} escape '\\'`,
          ),
      cursor === undefined
        ? undefined
        : sql`(${assetName.name}, ${assetLocation.name}) > (${cursor[0]}, ${cursor[1]})`,
    ];
    const rows = await db
      .select({
        model: assetName.name,
        location: assetLocation.name,
        quantity: sql<number>`count(*)::int`.mapWith(Number),
      })
      .from(asset)
      .innerJoin(assetName, eq(assetName.id, asset.assetNameId))
      .innerJoin(assetLocation, eq(assetLocation.id, asset.assetLocationId))
      .where(and(...conditions))
      .groupBy(assetName.name, assetLocation.name)
      .orderBy(asc(assetName.name), asc(assetLocation.name))
      .limit(query.limit + 1);

    const last = rows.at(query.limit - 1);

    return {
      rows: rows.slice(0, query.limit),
      nextCursor:
        rows.length > query.limit && last !== undefined
          ? JSON.stringify([last.model, last.location])
          : null,
    };
  },
};
