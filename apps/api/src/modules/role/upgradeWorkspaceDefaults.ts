import { asc } from 'drizzle-orm';

import { db } from '#/db/client';
import { organization } from '#/db/schema/auth';
import { seedCatalogue } from '#/db/seedCatalogue';
import { seedRoles } from './seedRoles';

/**
 * Additive catalogue changes ship on every deployment. Default-role changes
 * are one-time migrations instead: seeding an edited role must never undo an
 * administrator's later permission changes. Customised records are not reset.
 */
export const upgradeWorkspaceDefaults = async (): Promise<void> => {
  const workspaces = await db
    .select({ id: organization.id })
    .from(organization)
    .orderBy(asc(organization.id));

  for (const workspace of workspaces) {
    await seedCatalogue(workspace.id);
    await seedRoles(workspace.id);
  }
};
