import { assertNever } from '@fleeterp/shared';

import type { JOB_DEVICE_ACTIONS } from '#/db/schema/jobFormDevice';
import type { TASK_TYPE_ASSET_ACTIONS } from '#/db/schema/taskType';
import type { AnyRow } from '#/metadata/row';

export type AssetAction = (typeof TASK_TYPE_ASSET_ACTIONS)[number];
export type DeviceAction = (typeof JOB_DEVICE_ACTIONS)[number];

export type CompletedDevice = {
  deviceAction: DeviceAction;
  oldAssetId: string | null;
  newAssetId: string | null;
  vehiclePosition: string | null;
  simCardIccid: string | null;
  simCardMsisdn: string | null;
  simProviderId: string | null;
};

/** What the write-back reads off a completed job form. */
export type CompletedForm = {
  customerId: string;
  vehicleNo: string | null;
  oldAssetId: string | null;
  newAssetId: string | null;
  devices?: CompletedDevice[];
  // When the work was done: the end time the technician recorded, else the
  // moment the form was completed.
  doneAt: Date;
};

export type AssetChange = { assetId: string; values: AnyRow };

export const assetNeeded = (action: string): 'new' | 'old' | 'any' | 'none' => {
  if (action === 'install') return 'new';
  if (action === 'reinstall' || action === 'transfer') return 'any';
  if (action === 'service' || action === 'remove') return 'old';
  return 'none';
};

// A completed visit installs the device, taking it out of its storage bin.
const fitted = (form: CompletedForm, device?: CompletedDevice): AnyRow => ({
  status: 'installed',
  customerId: form.customerId,
  customerDivisionId: null,
  assetLocationId: null,
  vehicleRefName: form.vehicleNo,
  installedAt: form.doneAt,
  ...(device === undefined
    ? {}
    : {
        vehiclePosition: device.vehiclePosition,
        simCardIccid: device.simCardIccid,
        mobileNo: device.simCardMsisdn,
        simProviderId: device.simProviderId,
      }),
});

// The work order has no destination picker. Retain the device's last known
// depot, but make it explicit stock that can be reassigned in the record form.
const removed = (device?: CompletedDevice): AnyRow => ({
  status: 'in_stock',
  customerId: null,
  customerDivisionId: null,
  vehicleRefName: null,
  ...(device === undefined ? {} : { vehiclePosition: null }),
});

const deviceChanges = (
  form: CompletedForm,
  device: CompletedDevice,
): AssetChange[] => {
  switch (device.deviceAction) {
    case 'install':
      return device.newAssetId === null
        ? []
        : [{ assetId: device.newAssetId, values: fitted(form, device) }];
    case 'replace':
      return [
        ...(device.newAssetId === null
          ? []
          : [{ assetId: device.newAssetId, values: fitted(form, device) }]),
        ...(device.oldAssetId === null
          ? []
          : [{ assetId: device.oldAssetId, values: removed(device) }]),
      ];
    case 'remove':
      return device.oldAssetId === null
        ? []
        : [{ assetId: device.oldAssetId, values: removed(device) }];
    default:
      return assertNever(device.deviceAction);
  }
};

/**
 * What completing a job form writes to its assets. Multi-device rows take
 * precedence over the legacy pair, which remains for existing forms.
 */
export const assetChangesFor = (
  action: AssetAction,
  form: CompletedForm,
): AssetChange[] => {
  if (form.devices !== undefined && form.devices.length > 0) {
    return form.devices.flatMap((device) => deviceChanges(form, device));
  }

  const named = form.oldAssetId ?? form.newAssetId;
  const on = (values: AnyRow): AssetChange[] =>
    named === null ? [] : [{ assetId: named, values }];

  switch (action) {
    case 'install':
      return [
        ...(form.newAssetId === null
          ? []
          : [{ assetId: form.newAssetId, values: fitted(form) }]),
        ...(form.oldAssetId === null || form.oldAssetId === form.newAssetId
          ? []
          : [{ assetId: form.oldAssetId, values: removed() }]),
      ];
    case 'reinstall':
    case 'transfer':
      return on(fitted(form));
    case 'service':
      return on({ lastServiceAt: form.doneAt });
    case 'remove':
      return on(removed());
    case 'none':
      return [];
  }
};
