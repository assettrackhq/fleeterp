import { readFile } from 'node:fs/promises';

import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { role } from '#/db/schema/role';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
import { seedRoles } from '#/modules/role/seedRoles';
import {
  createTestWorkspace,
  dropTestWorkspace,
} from '../../../test/helpers/workspace';

const migration = readFile(
  new URL('../../db/migrations/0043_job-form-role-grants.sql', import.meta.url),
  'utf8',
);

const applyMigration = async () => {
  for (const statement of (await migration).split('--> statement-breakpoint')) {
    await db.execute(sql.raw(statement));
  }
};

describe('default role capability upgrades', () => {
  let workspaceId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    await db
      .update(role)
      .set({ permissions: ['jobForm.print'] })
      .where(
        and(eq(role.workspaceId, workspaceId), eq(role.key, 'technician')),
      );
  });

  afterAll(() => dropTestWorkspace(workspaceId));

  it('grants #135 once without restoring later revocations', async () => {
    await applyMigration();
    const upgraded = await resolvePermissions(workspaceId, ['technician']);
    expect(upgraded.has('jobForm.myJobs')).toBe(true);
    expect(upgraded.has('jobForm.print')).toBe(true);
    expect(upgraded.has('assets:read')).toBe(true);
    expect(upgraded.has('sim-cards:read')).toBe(false);

    await db
      .update(role)
      .set({ permissions: ['jobForm.print'] })
      .where(
        and(eq(role.workspaceId, workspaceId), eq(role.key, 'technician')),
      );
    await seedRoles(workspaceId);
    expect(
      [...(await resolvePermissions(workspaceId, ['technician']))].filter(
        (permission) => permission.startsWith('jobForm.'),
      ),
    ).toEqual(['jobForm.print']);
  });
});
