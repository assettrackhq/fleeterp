import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { member } from '#/db/schema/auth';
import { resolvePermissions } from './resolvePermissions';
import { parseRoleKeys } from './roleKeys';

/**
 * The users among a workspace's active members whose roles grant a
 * permission — who an event is news to. "Whoever may invoice it" is a
 * question about roles, so it is answered here rather than by a list of
 * names a module keeps.
 *
 * note: resolves once per distinct set of role keys, and a workspace has a
 * handful; if it shows up in a trace, share `resolvePermissions`' cache.
 */
export const membersHolding = async (
  workspaceId: string,
  permission: string,
): Promise<string[]> => {
  const members = await db
    .select({ userId: member.userId, role: member.role })
    .from(member)
    .where(
      and(eq(member.organizationId, workspaceId), isNull(member.deactivatedAt)),
    );

  const byRoles = new Map<string, Promise<boolean>>();
  const grants = (roleKeys: string | null): Promise<boolean> => {
    const key = roleKeys ?? '';
    const known = byRoles.get(key);

    if (known !== undefined) return known;

    const answer = resolvePermissions(
      workspaceId,
      parseRoleKeys(roleKeys),
    ).then((permissions) => permissions.has(permission));

    byRoles.set(key, answer);

    return answer;
  };

  const holds = await Promise.all(members.map((row) => grants(row.role)));

  return members.filter((_, index) => holds[index]).map((row) => row.userId);
};
