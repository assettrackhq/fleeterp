import type {
  ObjectPermission,
  Role,
  RoleCreate,
  RoleUpdate,
} from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { objectMetadata } from '#/db/schema/metadata';
import { role, roleObjectPermission } from '#/db/schema/role';
import { roleKeyFor } from './roleKeys';
import { countMembersByRole } from './roleMembers';

/**
 * The roles screen's reads and writes. Assigning a role to a person is the
 * members service's job; this one only defines what a role grants.
 */
type RoleRow = typeof role.$inferSelect;

const live = (workspaceId: string) =>
  and(eq(role.workspaceId, workspaceId), isNull(role.deletedAt));

const overridesOf = async (
  workspaceId: string,
): Promise<Map<string, ObjectPermission[]>> => {
  const rows = await db
    .select({
      roleId: roleObjectPermission.roleId,
      objectName: objectMetadata.namePlural,
      actions: roleObjectPermission.actions,
    })
    .from(roleObjectPermission)
    .innerJoin(
      objectMetadata,
      eq(objectMetadata.id, roleObjectPermission.objectMetadataId),
    )
    .where(eq(roleObjectPermission.workspaceId, workspaceId))
    .orderBy(asc(objectMetadata.namePlural));

  const byRole = new Map<string, ObjectPermission[]>();

  for (const { roleId, ...permission } of rows) {
    byRole.set(roleId, [...(byRole.get(roleId) ?? []), permission]);
  }

  return byRole;
};

const toRole = (
  row: RoleRow,
  overrides: Map<string, ObjectPermission[]>,
  counts: Map<string, number>,
): Role => ({
  id: row.id,
  key: row.key,
  label: row.label,
  description: row.description,
  hasFullAccess: row.hasFullAccess,
  isEditable: row.isEditable,
  permissions: row.permissions,
  recordActions: row.recordActions,
  objectPermissions: overrides.get(row.id) ?? [],
  memberCount: counts.get(row.key) ?? 0,
});

export const listRoles = async (workspaceId: string): Promise<Role[]> => {
  const [rows, overrides, counts] = await Promise.all([
    db
      .select()
      .from(role)
      .where(live(workspaceId))
      .orderBy(desc(role.hasFullAccess), asc(role.createdAt)),
    overridesOf(workspaceId),
    countMembersByRole(workspaceId),
  ]);

  return rows.map((row) => toRole(row, overrides, counts));
};

const getRole = async (workspaceId: string, roleId: string): Promise<Role> => {
  const found = (await listRoles(workspaceId)).find(({ id }) => id === roleId);

  if (found === undefined) {
    throw new ORPCError('NOT_FOUND', { message: 'No such role' });
  }

  return found;
};

const requireEditable = async (workspaceId: string, roleId: string) => {
  const found = await getRole(workspaceId, roleId);

  if (!found.isEditable) {
    throw new ORPCError('BAD_REQUEST', {
      message: `${found.label} is built in and cannot be changed`,
    });
  }

  return found;
};

export const createRole = async (
  workspaceId: string,
  actorId: string,
  input: RoleCreate,
): Promise<Role> => {
  const [created] = await db
    .insert(role)
    .values({
      workspaceId,
      key: roleKeyFor(
        input.label,
        new Set(
          (
            await db
              .select({ key: role.key })
              .from(role)
              .where(live(workspaceId))
          ).map((row) => row.key),
        ),
      ),
      label: input.label,
      description: input.description,
      createdBy: actorId,
      updatedBy: actorId,
    })
    .returning({ id: role.id });

  if (created === undefined) throw new ORPCError('INTERNAL_SERVER_ERROR');

  return getRole(workspaceId, created.id);
};

export const updateRole = async (
  workspaceId: string,
  actorId: string,
  input: RoleUpdate,
): Promise<Role> => {
  await requireEditable(workspaceId, input.roleId);

  const objects = await db
    .select({ id: objectMetadata.id, name: objectMetadata.namePlural })
    .from(objectMetadata)
    .where(eq(objectMetadata.workspaceId, workspaceId));
  const objectIds = new Map(objects.map((object) => [object.name, object.id]));

  const overrides = input.objectPermissions.map(({ objectName, actions }) => {
    const objectMetadataId = objectIds.get(objectName);

    if (objectMetadataId === undefined) {
      throw new ORPCError('BAD_REQUEST', {
        message: `No object named ${objectName}`,
      });
    }

    return {
      workspaceId,
      roleId: input.roleId,
      objectMetadataId,
      actions: [...new Set(actions)],
    };
  });

  // The overrides are replaced wholesale: the screen sends the matrix as it
  // stands, so what is not in it is no longer an exception.
  await db.transaction(async (tx) => {
    await tx
      .update(role)
      .set({
        label: input.label,
        description: input.description,
        permissions: [...new Set(input.permissions)],
        recordActions: [...new Set(input.recordActions)],
        updatedBy: actorId,
      })
      .where(and(live(workspaceId), eq(role.id, input.roleId)));
    await tx
      .delete(roleObjectPermission)
      .where(eq(roleObjectPermission.roleId, input.roleId));

    if (overrides.length > 0) {
      await tx.insert(roleObjectPermission).values(overrides);
    }
  });

  return getRole(workspaceId, input.roleId);
};

export const removeRole = async (
  workspaceId: string,
  actorId: string,
  roleId: string,
): Promise<void> => {
  const found = await requireEditable(workspaceId, roleId);

  // Refused rather than cascaded: taking a role away from people is a decision
  // about each of them, made on the Members screen.
  if (found.memberCount > 0) {
    throw new ORPCError('CONFLICT', {
      message: `${found.label} is held by ${found.memberCount} member(s); reassign them first`,
    });
  }

  await db
    .update(role)
    .set({ deletedAt: new Date(), deletedBy: actorId })
    .where(and(live(workspaceId), eq(role.id, roleId)));
};
