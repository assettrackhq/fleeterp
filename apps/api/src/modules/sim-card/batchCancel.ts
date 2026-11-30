import { ORPCError } from '@orpc/server';

import { db } from '#/db/client';
import { recordActivity } from '#/metadata/activityService';
import {
  requirePermission,
  requireRecord,
  updateRecord,
} from '#/metadata/recordGuards';
import type { WriteContext } from '#/metadata/recordRules';
import type { PostResult } from './batchGuards';

/** Cancelling is the other way out of an unposted batch. */
export const cancelBatch = async (
  context: WriteContext,
  objectName: string,
  batchId: string,
): Promise<PostResult> => {
  requirePermission(context, 'simCard.post', 'cancel a SIM batch');

  const { workspaceId, userId } = context;

  const from = await db.transaction(async (tx) => {
    const { object, row } = await requireRecord(
      tx,
      workspaceId,
      objectName,
      batchId,
    );

    if (!['unposted', 'request', 'emailed'].includes(String(row.status))) {
      throw new ORPCError('CONFLICT', {
        message: `A ${String(row.status)} batch cannot be cancelled`,
      });
    }

    await updateRecord(tx, workspaceId, object, batchId, {
      status: 'canceled',
      updatedBy: userId,
    });

    return String(row.status);
  });

  await recordActivity([
    {
      workspaceId,
      objectName,
      recordId: batchId,
      action: 'updated',
      changes: { status: { from, to: 'canceled' } },
      actorId: userId,
    },
  ]);

  return { status: 'canceled', simCards: 0 };
};
