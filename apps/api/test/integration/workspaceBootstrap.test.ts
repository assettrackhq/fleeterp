import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { assetType } from '#/db/schema/masterData';
import { taskType } from '#/db/schema/taskType';
import { seedLookups } from '#/db/seedLookups';
import { getObject } from '#/metadata/metadataService';
import { update } from '#/metadata/recordMutationService';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const liveWorkspaceRows = (
  table: typeof assetType | typeof taskType,
  workspaceId: string,
) =>
  db
    .select()
    .from(table)
    .where(and(eq(table.workspaceId, workspaceId), isNull(table.deletedAt)));

describe('new workspace starting metadata', () => {
  let workspaceId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  it('starts with tracker, vehicle camera and service job types', async () => {
    const [assetTypes, taskTypes] = await Promise.all([
      liveWorkspaceRows(assetType, workspaceId),
      liveWorkspaceRows(taskType, workspaceId),
    ]);

    expect(assetTypes.map((row) => row.name)).toEqual(
      expect.arrayContaining([
        'Standard Tracker',
        'ADAS Camera',
        'Dual Dash Camera',
      ]),
    );
    expect(taskTypes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'New Installation',
          assetAction: 'install',
        }),
        expect.objectContaining({
          name: 'Service Check',
          assetAction: 'service',
        }),
        expect.objectContaining({ name: 'Removal', assetAction: 'remove' }),
      ]),
    );
  });

  it('exposes both lookup lists to the normal metadata record editor', async () => {
    const [assetObject, taskObject, row] = await Promise.all([
      getObject(workspaceId, 'asset-types'),
      getObject(workspaceId, 'task-types'),
      liveWorkspaceRows(assetType, workspaceId).then((rows) => rows[0]),
    ]);

    expect(assetObject.menuGroup).toBe('masterData');
    expect(taskObject.menuGroup).toBe('masterData');
    expect(
      assetObject.fields.find((field) => field.name === 'name'),
    ).toMatchObject({
      isReadOnly: false,
    });
    expect(row).toBeDefined();
    if (row === undefined) throw new Error('Missing seeded asset type');

    const updated = await update(writeContextFor(workspaceId), {
      objectName: 'asset-types',
      recordId: row.id,
      values: { name: 'Fleet camera' },
    });

    expect(updated.name).toBe('Fleet camera');
  });

  it('does not add defaults over an existing workspace’s edits', async () => {
    const before = await liveWorkspaceRows(assetType, workspaceId);
    await seedLookups(workspaceId);
    const after = await liveWorkspaceRows(assetType, workspaceId);

    expect(after).toHaveLength(before.length);
    expect(after.map((row) => row.name)).toContain('Fleet camera');
    expect(after.map((row) => row.name)).not.toContain('Standard Tracker');
  });
});
