import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { member } from '#/db/schema/auth';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
import { parseRoleKeys } from '#/modules/role/roleKeys';
import { auth } from './auth';

/**
 * Who is calling, and what they may do in the workspace they are in.
 *
 * Shared by the oRPC middleware and the file routes, because a second reading
 * of the session is a second chance to get tenancy wrong — the workspace comes
 * from the session's active organisation and never from the request.
 */
export type AuthContext = {
  userId: string;
  workspaceId: string;
  permissions: ReadonlySet<string>;
  session: Awaited<ReturnType<typeof auth.api.getSession>>;
};

export const resolveAuthContext = async (
  headers: Headers,
): Promise<AuthContext | null> => {
  const session = await auth.api.getSession({ headers });
  const workspaceId = session?.session.activeOrganizationId;

  if (session === null || workspaceId === null || workspaceId === undefined) {
    return null;
  }

  // The caller's roles in *this* workspace, read on every request: a member
  // deactivated a second ago is out now, not when their session cookie expires.
  const [membership] = await db
    .select({ role: member.role })
    .from(member)
    .where(
      and(
        eq(member.organizationId, workspaceId),
        eq(member.userId, session.user.id),
        isNull(member.deactivatedAt),
      ),
    )
    .limit(1);

  if (membership === undefined) return null;

  return {
    userId: session.user.id,
    workspaceId,
    permissions: await resolvePermissions(
      workspaceId,
      parseRoleKeys(membership.role),
    ),
    session,
  };
};
