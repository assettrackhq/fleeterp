import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { objectMetadata } from '#/db/schema/metadata';
import { role, roleObjectPermission } from '#/db/schema/role';
import { DEFAULT_ROLES } from './defaultRoles';

/**
 * Writes the default roles a workspace lacks, by key. A role that already
 * exists is left exactly as the workspace edited it — re-running the seed must
 * not undo an administrator's changes.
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

  const existing = new Set(
    (
      await db
        .select({ key: role.key })
        .from(role)
        .where(and(eq(role.workspaceId, workspaceId), isNull(role.deletedAt)))
    ).map((row) => row.key),
  );

  for (const seedRole of DEFAULT_ROLES) {
    if (existing.has(seedRole.key)) continue;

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
