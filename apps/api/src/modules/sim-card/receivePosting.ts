import { ORPCError } from '@orpc/server';

import { db } from '#/db/client';
import { simCard } from '#/db/schema/simCard';
import { recordActivityIn } from '#/metadata/activityService';
import { getObject } from '#/metadata/metadataService';
import { getTable } from '#/metadata/objectRegistry';
import {
  requirePermission,
  requireRecord,
  requireStatus,
  requireText,
  updateRecord,
} from '#/metadata/recordGuards';
import {
  lockNumbering,
  reserveRecordNumbers,
} from '#/metadata/recordNumbering';
import type { WriteContext } from '#/metadata/recordRules';
import type { PostResult } from './batchGuards';
import { expandBatch } from './iccid';

/**
 * Posting a receive materialises the batch's serial range as stock: one
 * `sim_card` row per unit, status `blank`, each pointing back at the batch.
 *
 * The serials and ICCIDs are derived, never typed (see `iccid.ts`), and the
 * numbers come from the same generator every other record uses — a block of
 * them, under one lock, because a three-hundred-row batch would otherwise be
 * three hundred round trips racing each other.
 */
export const postReceive = async (
  context: WriteContext,
  batchId: string,
): Promise<PostResult> => {
  requirePermission(context, 'simCard.post', 'post a SIM batch');

  const { workspaceId, userId } = context;

  const created = await db.transaction(async (tx) => {
    const { object, row } = await requireRecord(
      tx,
      workspaceId,
      'sim-card-receives',
      batchId,
    );

    requireStatus(row, ['unposted'], 'receive batch');

    const prefix = requireText(row, 'prefix', 'A prefix');
    const startNumber = requireText(row, 'batchStartNumber', 'A start number');
    const iccidPrefix = requireText(row, 'iccidPrefix', 'An ICCID prefix');
    const quantity = typeof row.batchQty === 'number' ? row.batchQty : 0;

    if (quantity < 1) {
      throw new ORPCError('BAD_REQUEST', {
        message: 'A batch with no quantity has nothing to post',
        data: { field: 'batchQty' },
      });
    }

    const sims = expandBatch({ prefix, startNumber, quantity, iccidPrefix });

    const simObject = await getObject(workspaceId, 'sim-cards');

    await lockNumbering(tx, workspaceId, simObject.tableName);

    const numbers =
      (await reserveRecordNumbers(
        tx,
        simObject,
        getTable(simObject.tableName),
        workspaceId,
        sims.length,
      )) ?? [];

    const receivedAt =
      row.receiveDate instanceof Date ? row.receiveDate : new Date();

    const rows = await tx
      .insert(simCard)
      .values(
        sims.map((sim, index) => ({
          workspaceId,
          recordNumber: numbers[index] ?? `${prefix}${sim.serialNumber}`,
          serialNumber: sim.serialNumber,
          iccid: sim.iccid,
          providerId: row.providerId as string | null,
          simTypeId: row.simTypeId as string | null,
          price: row.price,
          status: 'blank' as const,
          receivedAt,
          simCardReceiveId: batchId,
          createdBy: userId,
          updatedBy: userId,
        })),
      )
      .returning({ id: simCard.id });

    await updateRecord(tx, workspaceId, object, batchId, {
      status: 'posted',
      postedAt: new Date(),
      updatedBy: userId,
    });

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName: 'sim-card-receives',
        recordId: batchId,
        action: 'updated',
        changes: {
          status: { from: 'unposted', to: 'posted' },
        },
        actorId: userId,
      },
    ]);

    return rows;
  });

  return { status: 'posted', simCards: created.length };
};
