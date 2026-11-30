import { and, eq, inArray, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { objectMetadata } from '#/db/schema/metadata';
import { role, roleObjectPermission } from '#/db/schema/role';
import { effectivePermissions } from './effectivePermissions';

/**
 * The permissions behind a member's role keys in one workspace. A key with no
 * live role — deleted, or mistyped by hand — contributes nothing rather than
 * failing the request, so one bad key cannot lock someone out of what their
 * other roles allow.
 *
 * note: three reads on every request. If that shows up in a trace, cache by
 * (workspace, keys) and drop the entry on any role write.
 */
export const resolvePermissions = async (
  workspaceId: string,
  roleKeys: readonly string[],
): Promise<ReadonlySet<string>> => {
  const roles =
    roleKeys.length === 0
      ? []
      : await db
          .select({
            id: role.id,
            hasFullAccess: role.hasFullAccess,
            permissions: role.permissions,
            recordActions: role.recordActions,
          })
          .from(role)
          .where(
            and(
              eq(role.workspaceId, workspaceId),
              inArray(role.key, [...roleKeys]),
              isNull(role.deletedAt),
            ),
          );

  const [overrides, objects] = await Promise.all([
    roles.length === 0
      ? []
      : db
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
          .where(
            inArray(
              roleObjectPermission.roleId,
              roles.map((row) => row.id),
            ),
          ),
    db
      .select({ name: objectMetadata.namePlural })
      .from(objectMetadata)
      .where(
        and(
          eq(objectMetadata.workspaceId, workspaceId),
          isNull(objectMetadata.deletedAt),
        ),
      ),
  ]);

  return effectivePermissions(
    roles.map((row) => ({
      ...row,
      overrides: new Map(
        overrides
          .filter((override) => override.roleId === row.id)
          .map((override) => [override.objectName, override.actions]),
      ),
    })),
    objects.map((object) => object.name),
  );
};
