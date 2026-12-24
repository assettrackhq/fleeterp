import { asc } from 'drizzle-orm';

import { db } from '#/db/client';
import { organization } from '#/db/schema/auth';
import { seedCatalogue } from '#/db/seedCatalogue';
import { seedRoles } from './seedRoles';

/**
 * Additively ship new default-role capabilities before the API or its worker
 * starts. Custom restrictions remain untouched, and no seed data is reset.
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
