import { ORPCError } from '@orpc/server';
import { and, eq, isNull } from 'drizzle-orm';

import { jobForm } from '#/db/schema/jobForm';
import type { Tx } from '#/metadata/recordNumbering';
import type { RecordRules } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';

const requireAsset = (device: AnyRow, field: string): void => {
  if (typeof device[field] === 'string') return;

  const label =
    device.deviceAction === 'replace' ? 'replacement' : device.deviceAction;
  throw new ORPCError('BAD_REQUEST', {
    message: `A ${label} device needs its ${field === 'newAssetId' ? 'new' : 'old'} asset.`,
    data: { field },
  });
};

const validateDevice = (device: AnyRow): void => {
  if (device.deviceAction === 'install') requireAsset(device, 'newAssetId');
  if (device.deviceAction === 'remove') requireAsset(device, 'oldAssetId');
  if (device.deviceAction === 'replace') {
    requireAsset(device, 'oldAssetId');
    requireAsset(device, 'newAssetId');
  }

  if (
    device.deviceAction === 'replace' &&
    device.oldAssetId === device.newAssetId
  ) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'A replacement needs two different assets.',
      data: { field: 'newAssetId' },
    });
  }
};

/** Locking the parent also serialises a late line write with its completion. */
const requireOpenParent = async (
  tx: Tx,
  workspaceId: string,
  device: AnyRow,
): Promise<void> => {
  if (typeof device.jobFormId !== 'string') return;

  const [parent] = await tx
    .select({ status: jobForm.status })
    .from(jobForm)
    .where(
      and(
        eq(jobForm.workspaceId, workspaceId),
        eq(jobForm.id, device.jobFormId),
        isNull(jobForm.deletedAt),
      ),
    )
    .limit(1)
    .for('update');

  if (parent?.status === 'completed') {
    throw new ORPCError('CONFLICT', {
      message: 'A completed job form keeps its device list unchanged.',
      data: { field: 'jobFormId' },
    });
  }
};

export const jobFormDeviceRules: RecordRules = {
  beforeCreate: async ({ tx, values, context }) => {
    validateDevice(values);
    await requireOpenParent(tx, context.workspaceId, values);
    return {};
  },
  beforeUpdate: async ({ tx, current, values, context }) => {
    if (values.jobFormId !== undefined) {
      await requireOpenParent(tx, context.workspaceId, current);
    }
    const device = { ...current, ...values };
    validateDevice(device);
    await requireOpenParent(tx, context.workspaceId, device);
    return {};
  },
  beforeDelete: async ({ tx, current, context }) =>
    requireOpenParent(tx, context.workspaceId, current),
};
