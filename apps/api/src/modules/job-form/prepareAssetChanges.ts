import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import { asset } from '#/db/schema/asset';
import { assetLocation } from '#/db/schema/masterData';
import type { Queryable } from '#/metadata/recordNumbering';
import type { AssetChange } from './assetWriteBack';

const needsFallback = (
  before: { lastStockLocationId: string | null } | undefined,
  status: unknown,
) =>
  status === 'in_stock' &&
  (before?.lastStockLocationId === null ||
    before?.lastStockLocationId === undefined);

/**
 * A device returns to its last depot, or an explicit reassignment queue. This
 * runs before the first write inside the completion's own transaction.
 */
export const prepareAssetChanges = async (
  tx: Queryable,
  workspaceId: string,
  changes: AssetChange[],
): Promise<AssetChange[]> => {
  if (changes.length === 0) return changes;
  const rows = await tx
    .select({
      id: asset.id,
      status: asset.status,
      assetLocationId: asset.assetLocationId,
      lastStockLocationId: asset.lastStockLocationId,
    })
    .from(asset)
    .where(
      and(
        eq(asset.workspaceId, workspaceId),
        inArray(asset.id, [
          ...new Set(changes.map((change) => change.assetId)),
        ]),
      ),
    );
  const previous = new Map(rows.map((row) => [row.id, row]));

  let fallbackId: string | null = null;
  if (
    changes.some(({ assetId, values }) =>
      needsFallback(previous.get(assetId), values.status),
    )
  ) {
    await tx
      .insert(assetLocation)
      .values([
        {
          workspaceId,
          name: 'Unassigned stock',
          recordNumber: 'STOCK-UNASSIGNED',
        },
      ])
      .onConflictDoNothing();
    const [location] = await tx
      .select({ id: assetLocation.id })
      .from(assetLocation)
      .where(
        and(
          eq(assetLocation.workspaceId, workspaceId),
          eq(assetLocation.name, 'Unassigned stock'),
          isNull(assetLocation.deletedAt),
        ),
      )
      .orderBy(asc(assetLocation.id))
      .limit(1);
    if (location === undefined) throw new Error('Stock location unavailable');
    fallbackId = location.id;
  }

  return changes.map(({ assetId, values }) => {
    const before = previous.get(assetId);
    const update =
      before?.status === 'in_stock' && values.status === 'installed'
        ? { lastStockLocationId: before.assetLocationId }
        : {};
    if (values.status === 'in_stock') {
      return {
        assetId,
        values: {
          ...values,
          ...update,
          assetLocationId: before?.lastStockLocationId ?? fallbackId,
        },
      };
    }
    return { assetId, values: { ...values, ...update } };
  });
};
