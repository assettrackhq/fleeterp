import { eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { assetLocation, assetType, priceLevel } from '#/db/schema/masterData';
import { type TASK_TYPE_ASSET_ACTIONS, taskType } from '#/db/schema/taskType';
import { pad } from './seedHelpers';

/**
 * The price levels, asset types and task types a workspace starts with — the
 * live system's own. They are records the
 * workspace edits like any other; these rows are only where it starts, and
 * migration 0024 wrote the same ones for the workspaces that existed then.
 *
 * Seeded with the workspace rather than with the demo data: a document line
 * cannot be priced without a default level, nor a job form raised without a
 * task.
 */
export const PRICE_LEVEL_NAMES = [
  'Retail',
  'Level 2',
  'Level 3',
  'Level 4',
  'Level 5',
] as const;

export const ASSET_TYPE_NAMES = [
  'Standard Tracker',
  'Tracking Sim Only',
  'Satellite Tracker',
  'Data Sim Only',
  'Personal Tracker',
  'ADAS Camera',
  'Solar Tracker',
  'Dual Dash Camera',
  'Laminate',
] as const;

type TaskTypeSeed = {
  name: string;
  formPrefix: string;
  withAsset: boolean;
  assetAction: (typeof TASK_TYPE_ASSET_ACTIONS)[number];
  // The alias of the service product it is invoiced as. Linked once the demo
  // products exist (`seedProducts`); a workspace without them leaves it unset.
  billedAs: string | null;
};

export const TASK_TYPES: TaskTypeSeed[] = [
  {
    name: 'New Installation',
    formPrefix: 'NEW',
    withAsset: true,
    assetAction: 'install',
    billedAs: 'INSTD',
  },
  {
    name: 'Service Check',
    formPrefix: 'SRC',
    withAsset: true,
    assetAction: 'service',
    billedAs: 'SVC',
  },
  {
    name: 'Removal',
    formPrefix: 'RMV',
    withAsset: true,
    assetAction: 'remove',
    billedAs: 'RMTR',
  },
  {
    name: 'Transfer',
    formPrefix: 'TRF',
    withAsset: true,
    assetAction: 'transfer',
    billedAs: 'RMTR',
  },
  {
    name: 'Reinstallation',
    formPrefix: 'RIN',
    withAsset: true,
    assetAction: 'reinstall',
    billedAs: 'INSTD',
  },
  // The legacy form's free-text "Other Task", which names no asset.
  {
    name: 'Other Task',
    formPrefix: 'OTH',
    withAsset: false,
    assetAction: 'none',
    billedAs: null,
  },
];

const numbered = <Row>(workspaceId: string, prefix: string, rows: Row[]) =>
  rows.map((row, index) => ({
    workspaceId,
    recordNumber: `${prefix}${pad(index + 1, 5)}`,
    ...row,
  }));

const isEmpty = async (
  table: typeof priceLevel | typeof assetType | typeof taskType,
  workspaceId: string,
): Promise<boolean> =>
  (await db.$count(table, eq(table.workspaceId, workspaceId))) === 0;

/**
 * Per table, like the catalogue: a workspace that already has price levels
 * keeps exactly the ones it has, renamed or not.
 */
export const seedLookups = async (workspaceId: string): Promise<void> => {
  // A removed device with no former depot has an explicit reassignment queue.
  await db
    .insert(assetLocation)
    .values({
      workspaceId,
      name: 'Unassigned stock',
      recordNumber: 'TP-AL00000',
    })
    .onConflictDoNothing();

  if (await isEmpty(priceLevel, workspaceId)) {
    await db.insert(priceLevel).values(
      numbered(
        workspaceId,
        'TP-LV',
        PRICE_LEVEL_NAMES.map((name, index) => ({
          name,
          isDefault: index === 0,
        })),
      ),
    );
  }

  if (await isEmpty(assetType, workspaceId)) {
    await db.insert(assetType).values(
      numbered(
        workspaceId,
        'TP-AT',
        ASSET_TYPE_NAMES.map((name) => ({ name })),
      ),
    );
  }

  if (await isEmpty(taskType, workspaceId)) {
    await db.insert(taskType).values(
      numbered(
        workspaceId,
        'TP-TT',
        TASK_TYPES.map(({ name, formPrefix, withAsset, assetAction }) => ({
          name,
          formPrefix,
          withAsset,
          assetAction,
        })),
      ),
    );
  }
};
