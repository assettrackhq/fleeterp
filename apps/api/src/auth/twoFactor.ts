import {
  APIError,
  createAuthMiddleware,
  getAuthoritativeSessionFromCtx,
} from 'better-auth/api';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { member } from '#/db/schema/auth';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
import { parseRoleKeys } from '#/modules/role/roleKeys';
import { requiresTwoFactor } from './twoFactorPolicy';

/** Ordinary users may opt out; a workspace's administrators may not. */
export const preventAdministratorDisable = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== '/two-factor/disable') return;
  // Global hooks run before the endpoint's sessionMiddleware; load the
  // authoritative session explicitly rather than mistaking null for a member.
  const session = await getAuthoritativeSessionFromCtx(ctx);
  if (!session) return;
  const workspaceId = session.session.activeOrganizationId as
    | string
    | undefined;
  if (!workspaceId) return;

  const [membership] = await db
    .select({ role: member.role })
    .from(member)
    .where(
      and(
        eq(member.userId, session.user.id),
        eq(member.organizationId, workspaceId),
        isNull(member.deactivatedAt),
      ),
    )
    .limit(1);
  if (!membership) return;

  const permissions = await resolvePermissions(
    workspaceId,
    parseRoleKeys(membership.role),
  );
  if (requiresTwoFactor(permissions, false)) {
    throw new APIError('FORBIDDEN', {
      message:
        'Workspace administrators must keep two-factor authentication enabled.',
    });
  }
});
