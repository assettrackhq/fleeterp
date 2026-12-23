import { ORPCError } from '@orpc/server';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { simCard } from '#/db/schema/simCard';
import { recordActivityIn } from '#/metadata/activityService';
import {
  requirePermission,
  requireRecord,
  updateRecord,
} from '#/metadata/recordGuards';
import type { WriteContext } from '#/metadata/recordRules';
import type { PostResult } from './batchGuards';

/**
 * Posting a carrier request applies it to the SIMs that point at the batch.
 *
 * Membership is the relation on the SIM, not a second list on the batch: a SIM
 * joins an activation the way any record joins any other, so there is nothing
 * to keep in step and no way for the two to disagree.
 */
const postRequest = async (
  context: WriteContext,
  batchId: string,
  document: {
    objectName: string;
    label: string;
    linkField: 'simCardActivationId' | 'simCardDeactivationId';
    fromStatus: readonly string[];
    toStatus: string;
    simFrom: 'blank' | 'active';
    simTo: 'active' | 'deactivate';
    dateField: 'activationDate' | 'deactivationDate';
    simDateField: 'activatedAt' | 'deactivatedAt';
  },
): Promise<PostResult> => {
  requirePermission(context, 'simCard.post', 'post a SIM batch');

  const { workspaceId, userId } = context;

  const touched = await db.transaction(async (tx) => {
    const { object, row } = await requireRecord(
      tx,
      workspaceId,
      document.objectName,
      batchId,
    );

    if (!document.fromStatus.includes(String(row.status))) {
      throw new ORPCError('CONFLICT', {
        message: `A ${String(row.status)} ${document.label} cannot be posted`,
      });
    }

    const at =
      row[document.dateField] instanceof Date
        ? (row[document.dateField] as Date)
        : new Date();

    const updated = await tx
      .update(simCard)
      .set({
        status: document.simTo,
        [document.simDateField]: at,
        updatedBy: userId,
      } as never)
      .where(
        and(
          eq(simCard.workspaceId, workspaceId),
          eq(simCard[document.linkField], batchId),
          eq(simCard.status, document.simFrom),
          isNull(simCard.deletedAt),
        ),
      )
      .returning({ id: simCard.id });

    await updateRecord(tx, workspaceId, object, batchId, {
      status: document.toStatus,
      [document.dateField]: at,
      updatedBy: userId,
    });

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName: document.objectName,
        recordId: batchId,
        action: 'updated',
        changes: {
          status: { from: String(row.status), to: document.toStatus },
        },
        actorId: userId,
      },
    ]);

    return { rows: updated };
  });

  return { status: document.toStatus, simCards: touched.rows.length };
};

export const postActivation = (
  context: WriteContext,
  batchId: string,
): Promise<PostResult> =>
  postRequest(context, batchId, {
    objectName: 'sim-card-activations',
    label: 'activation batch',
    linkField: 'simCardActivationId',
    // The carrier confirms an activation it was mailed, but a batch handed over
    // by phone never reached `emailed` — both are the same event here.
    fromStatus: ['request', 'emailed'],
    toStatus: 'activated',
    simFrom: 'blank',
    simTo: 'active',
    dateField: 'activationDate',
    simDateField: 'activatedAt',
  });

export const postDeactivation = (
  context: WriteContext,
  batchId: string,
): Promise<PostResult> =>
  postRequest(context, batchId, {
    objectName: 'sim-card-deactivations',
    label: 'deactivation batch',
    linkField: 'simCardDeactivationId',
    fromStatus: ['request', 'emailed'],
    toStatus: 'deactivated',
    simFrom: 'active',
    simTo: 'deactivate',
    dateField: 'deactivationDate',
    simDateField: 'deactivatedAt',
  });
