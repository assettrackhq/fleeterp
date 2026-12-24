import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { objectMetadata } from '#/db/schema/metadata';
import { role, roleObjectPermission } from '#/db/schema/role';
import { DEFAULT_ROLES } from './defaultRoles';

/**
 * Creates any missing default roles and adds newly shipped capabilities by
 * union. A re-run never removes a capability or changes object overrides, so
 * old workspaces gain new work without losing an administrator's restrictions.
 *
 * Runs after the catalogue: an object override names an object, and a name
 * that is not in the catalogue is a typo in `DEFAULT_ROLES`, so it throws.
 */
export const seedRoles = async (workspaceId: string): Promise<void> => {
  const objects = await db
    .select({ id: objectMetadata.id, name: objectMetadata.namePlural })
    .from(objectMetadata)
    .where(
      and(
        eq(objectMetadata.workspaceId, workspaceId),
        isNull(objectMetadata.deletedAt),
      ),
    );
  const objectIds = new Map(objects.map((object) => [object.name, object.id]));

  const existing = new Map(
    (
      await db
        .select({ key: role.key, permissions: role.permissions })
        .from(role)
        .where(and(eq(role.workspaceId, workspaceId), isNull(role.deletedAt)))
    ).map((row) => [row.key, row.permissions]),
  );

  for (const seedRole of DEFAULT_ROLES) {
    const existingPermissions = existing.get(seedRole.key);
    if (existingPermissions !== undefined) {
      const permissions = [
        ...new Set([...existingPermissions, ...seedRole.permissions]),
      ];
      if (permissions.length !== existingPermissions.length) {
        await db
          .update(role)
          .set({ permissions })
          .where(
            and(eq(role.workspaceId, workspaceId), eq(role.key, seedRole.key)),
          );
      }
      continue;
    }

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(role)
        .values({
          workspaceId,
          key: seedRole.key,
          label: seedRole.label,
          description: seedRole.description,
          hasFullAccess: seedRole.hasFullAccess === true,
          isEditable: seedRole.hasFullAccess !== true,
          permissions: seedRole.permissions,
          recordActions: seedRole.recordActions,
        })
        .returning({ id: role.id });

      const overrides = Object.entries(seedRole.objects ?? {});

      if (created === undefined || overrides.length === 0) return;

      await tx.insert(roleObjectPermission).values(
        overrides.map(([objectName, actions]) => {
          const objectMetadataId = objectIds.get(objectName);

          if (objectMetadataId === undefined) {
            throw new Error(
              `Role ${seedRole.key} names ${objectName}, which is not in the catalogue`,
            );
          }

          return { workspaceId, roleId: created.id, objectMetadataId, actions };
        }),
      );
    });
  }
};
