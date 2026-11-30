import type { TASK_TYPE_ASSET_ACTIONS } from '#/db/schema/taskType';
import type { AnyRow } from '#/metadata/row';

export type AssetAction = (typeof TASK_TYPE_ASSET_ACTIONS)[number];

/** What the write-back reads off a completed job form. */
export type CompletedForm = {
  customerId: string;
  vehicleNo: string | null;
  oldAssetId: string | null;
  newAssetId: string | null;
  // When the work was done: the end time the technician recorded, else the
  // moment the form was completed.
  doneAt: Date;
};

export type AssetChange = { assetId: string; values: AnyRow };

// On this customer's vehicle, working.
const fitted = (form: CompletedForm): AnyRow => ({
  status: 'active',
  customerId: form.customerId,
  vehicleRefName: form.vehicleNo,
  installedAt: form.doneAt,
});

// Off the vehicle and out of service; still the customer's device.
const REMOVED: AnyRow = { status: 'nonactive', vehicleRefName: null };

/**
 * Which asset a task has to name before its form can be completed: the new
 * one for an installation, either for the rest, none for "Other Task".
 */
export const assetNeeded = (action: AssetAction): 'new' | 'any' | null => {
  if (action === 'none') return null;

  return action === 'install' ? 'new' : 'any';
};

/**
 * **Decided, not observed.** What completing a job form writes to
 * the asset master, per task type. The legacy form promises that "the updates
 * will be applied once this job form is completed"; which updates was never
 * visible, so this is the standard reading of each task:
 *
 * - **install** fits the new asset to the form's vehicle for its customer; an
 *   old asset on the same form is the one it replaces, and comes off.
 * - **reinstall** and **transfer** fit the asset the form names — the old one,
 *   else the new — to the form's vehicle: back on, or moved over.
 * - **service** stamps the asset's last service.
 * - **remove** takes the asset off the vehicle and out of service.
 */
export const assetChangesFor = (
  action: AssetAction,
  form: CompletedForm,
): AssetChange[] => {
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
          : [{ assetId: form.oldAssetId, values: REMOVED }]),
      ];
    case 'reinstall':
    case 'transfer':
      return on(fitted(form));
    case 'service':
      return on({ lastServiceAt: form.doneAt });
    case 'remove':
      return on(REMOVED);
    case 'none':
      return [];
  }
};
