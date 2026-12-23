import { ORPCError } from '@orpc/server';

import { db } from '#/db/client';
import { recordActivityIn } from '#/metadata/activityService';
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

  await db.transaction(async (tx) => {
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

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName,
        recordId: batchId,
        action: 'updated',
        changes: { status: { from: String(row.status), to: 'canceled' } },
        actorId: userId,
      },
    ]);

    return String(row.status);
  });

  return { status: 'canceled', simCards: 0 };
};
