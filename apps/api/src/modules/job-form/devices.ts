import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { asset } from '#/db/schema/asset';
import { jobFormDevice } from '#/db/schema/jobFormDevice';
import { simCard } from '#/db/schema/simCard';
import type { Queryable } from '#/metadata/recordNumbering';

export type JobDevice = {
  deviceAction: 'install' | 'replace' | 'remove';
  oldAssetId: string | null;
  newAssetId: string | null;
  vehiclePosition: string | null;
  simCardId: string | null;
  oldRecordNumber: string | null;
  newRecordNumber: string | null;
  serialNumber: string | null;
  imei: string | null;
  newAssetTypeId: string | null;
  simRecordNumber: string | null;
  simCardIccid: string | null;
  simCardMsisdn: string | null;
  simProviderId: string | null;
};

/** The live device rows on a form, with the identifiers its documents show. */
export const loadJobDevices = async (
  queryable: Queryable,
  workspaceId: string,
  jobFormId: string,
): Promise<JobDevice[]> => {
  const oldAsset = alias(asset, 'old_asset');
  const newAsset = alias(asset, 'new_asset');

  return queryable
    .select({
      deviceAction: jobFormDevice.deviceAction,
      oldAssetId: jobFormDevice.oldAssetId,
      newAssetId: jobFormDevice.newAssetId,
      vehiclePosition: jobFormDevice.vehiclePosition,
      simCardId: jobFormDevice.simCardId,
      oldRecordNumber: oldAsset.recordNumber,
      newRecordNumber: newAsset.recordNumber,
      serialNumber: sql<
        string | null
      >`coalesce(${newAsset.serialNumber}, ${oldAsset.serialNumber})`,
      imei: sql<string | null>`coalesce(${newAsset.imei}, ${oldAsset.imei})`,
      newAssetTypeId: newAsset.assetTypeId,
      simRecordNumber: simCard.recordNumber,
      simCardIccid: simCard.iccid,
      simCardMsisdn: simCard.msisdn,
      simProviderId: simCard.providerId,
    })
    .from(jobFormDevice)
    .leftJoin(
      oldAsset,
      and(
        eq(jobFormDevice.oldAssetId, oldAsset.id),
        eq(oldAsset.workspaceId, workspaceId),
      ),
    )
    .leftJoin(
      newAsset,
      and(
        eq(jobFormDevice.newAssetId, newAsset.id),
        eq(newAsset.workspaceId, workspaceId),
      ),
    )
    .leftJoin(
      simCard,
      and(
        eq(jobFormDevice.simCardId, simCard.id),
        eq(simCard.workspaceId, workspaceId),
      ),
    )
    .where(
      and(
        eq(jobFormDevice.workspaceId, workspaceId),
        eq(jobFormDevice.jobFormId, jobFormId),
        isNull(jobFormDevice.deletedAt),
      ),
    )
    .orderBy(asc(jobFormDevice.createdAt), asc(jobFormDevice.id));
};

/** One line suitable for the job-form table and the invoice description. */
export const jobDeviceDescription = (device: JobDevice): string => {
  const record = device.newRecordNumber ?? device.oldRecordNumber ?? 'Device';
  const identifiers = [
    device.serialNumber === null ? null : `Serial ${device.serialNumber}`,
    device.imei === null ? null : `IMEI ${device.imei}`,
    device.vehiclePosition === null
      ? null
      : `Position ${device.vehiclePosition}`,
    device.simCardIccid === null && device.simRecordNumber === null
      ? null
      : `SIM ${device.simCardIccid ?? device.simRecordNumber}`,
  ].filter((part) => part !== null);

  return [record, ...identifiers].join(' — ');
};
