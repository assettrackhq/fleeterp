import { ORPCError } from '@orpc/server';
import { and, eq } from 'drizzle-orm';

import { taskType } from '#/db/schema/taskType';
import {
  type ActivityWrite,
  recordActivityIn,
} from '#/metadata/activityService';
import { diffOf } from '#/metadata/recordDiff';
import { requireRecord, updateRecord } from '#/metadata/recordGuards';
import type { Queryable, Tx } from '#/metadata/recordNumbering';
import type { WriteContext } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';
import { assertAssetLifecycle } from '#/modules/asset/assetRules';
import { notifyHolders } from '#/modules/notification/notify';
import {
  type AssetAction,
  assetChangesFor,
  assetNeeded,
  type CompletedForm,
} from './assetWriteBack';
import { loadJobDevices } from './devices';
import { prepareAssetChanges } from './prepareAssetChanges';

const idOrNull = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;

const taskOf = async (
  tx: Queryable,
  workspaceId: string,
  taskTypeId: unknown,
): Promise<{
  name: string;
  assetAction: AssetAction;
  billedAsProductId: string | null;
}> => {
  const [task] = await tx
    .select({
      name: taskType.name,
      assetAction: taskType.assetAction,
      billedAsProductId: taskType.billedAsProductId,
    })
    .from(taskType)
    .where(
      and(
        eq(taskType.workspaceId, workspaceId),
        eq(taskType.id, String(taskTypeId)),
      ),
    )
    .limit(1);

  return task ?? { name: 'task', assetAction: 'none', billedAsProductId: null };
};

/**
 * Refuses to complete a form that does not name the asset its task acts on —
 * a completed installation with no device would be a record of nothing.
 * `form` is the row as it will be after the write.
 */
export const requireCompletable = async (
  tx: Queryable,
  workspaceId: string,
  form: AnyRow,
): Promise<void> => {
  const devices = await loadJobDevices(tx, workspaceId, String(form.id));
  if (devices.length > 0) return;

  const task = await taskOf(tx, workspaceId, form.taskTypeId);
  const needed = assetNeeded(task.assetAction);
  const isMissing =
    needed === 'new'
      ? idOrNull(form.newAssetId) === null
      : needed === 'any' &&
        idOrNull(form.oldAssetId) === null &&
        idOrNull(form.newAssetId) === null;

  if (isMissing) {
    throw new ORPCError('BAD_REQUEST', {
      message: `A ${task.name} is completed against ${needed === 'new' ? 'the new asset' : 'an asset'}: choose it on the form first`,
      data: { field: needed === 'new' ? 'newAssetId' : 'oldAssetId' },
    });
  }
};

/**
 * Applies a just-completed form to the asset master, inside the transaction
 * that completed it, and writes each asset's history in the same
 * transaction: if the completion rolls back, so does everything it did.
 *
 * A task that is billed is then waiting on whoever invoices it, so they are
 * told — the legacy flow where the technician finishes and billing is phoned.
 */
export const applyCompletion = async (
  tx: Tx,
  { workspaceId, userId }: WriteContext,
  form: AnyRow,
): Promise<void> => {
  const task = await taskOf(tx, workspaceId, form.taskTypeId);
  const devices = await loadJobDevices(tx, workspaceId, String(form.id));
  const completed: CompletedForm = {
    customerId: String(form.customerId),
    vehicleNo: typeof form.vehicleNo === 'string' ? form.vehicleNo : null,
    oldAssetId: idOrNull(form.oldAssetId),
    newAssetId: idOrNull(form.newAssetId),
    devices: devices.map((device) => ({
      deviceAction: device.deviceAction,
      oldAssetId: device.oldAssetId,
      newAssetId: device.newAssetId,
      vehiclePosition: device.vehiclePosition,
      simCardIccid: device.simCardIccid,
      simCardMsisdn: device.simCardMsisdn,
      simProviderId: device.simProviderId,
    })),
    doneAt:
      form.installEndAt instanceof Date
        ? form.installEndAt
        : ((form.completedAt as Date | null) ?? new Date()),
  };
  const history: ActivityWrite[] = [];

  for (const { assetId, values } of await prepareAssetChanges(
    tx,
    workspaceId,
    assetChangesFor(task.assetAction, completed),
  )) {
    const { object, row } = await requireRecord(
      tx,
      workspaceId,
      'assets',
      assetId,
    );

    const next = { ...values, updatedBy: userId };

    assertAssetLifecycle({ ...row, ...next });
    await updateRecord(tx, workspaceId, object, assetId, next);

    history.push({
      workspaceId,
      objectName: 'assets',
      recordId: assetId,
      action: 'updated',
      changes: diffOf(object, row, { ...row, ...values }),
      actorId: userId,
    });
  }

  for (const device of devices) {
    if (device.simCardId === null || device.newAssetId === null) continue;

    const { object, row } = await requireRecord(
      tx,
      workspaceId,
      'sim-cards',
      device.simCardId,
    );
    const values = { assetId: device.newAssetId, updatedBy: userId };

    await updateRecord(tx, workspaceId, object, device.simCardId, values);
    history.push({
      workspaceId,
      objectName: 'sim-cards',
      recordId: device.simCardId,
      action: 'updated',
      changes: diffOf(object, row, { ...row, ...values }),
      actorId: userId,
    });
  }

  await recordActivityIn(tx, history);

  if (task.billedAsProductId !== null) {
    await notifyHolders(
      tx,
      workspaceId,
      'sales.convert',
      {
        kind: 'jobFormCompleted',
        title: `${String(form.recordNumber)} is ready to invoice`,
        body: [task.name, completed.vehicleNo].filter(Boolean).join(' — '),
        objectName: 'job-forms',
        recordId: String(form.id),
      },
      userId,
    );
  }
};
