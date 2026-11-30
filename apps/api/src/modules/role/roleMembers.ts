import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { member } from '#/db/schema/auth';
import { role } from '#/db/schema/role';
import { parseRoleKeys } from './roleKeys';

/** How many memberships, active or not, hold each role key. */
export const countMembersByRole = async (
  workspaceId: string,
): Promise<Map<string, number>> => {
  const rows = await db
    .select({ role: member.role })
    .from(member)
    .where(eq(member.organizationId, workspaceId));

  const counts = new Map<string, number>();

  for (const key of rows.flatMap((row) => parseRoleKeys(row.role))) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return counts;
};

/** The keys of the roles that grant everything — in practice, Admin. */
export const fullAccessRoleKeys = async (
  workspaceId: string,
): Promise<Set<string>> =>
  new Set(
    (
      await db
        .select({ key: role.key })
        .from(role)
        .where(
          and(
            eq(role.workspaceId, workspaceId),
            eq(role.hasFullAccess, true),
            isNull(role.deletedAt),
          ),
        )
    ).map((row) => row.key),
  );
