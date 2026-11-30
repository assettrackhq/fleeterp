import { ORPCError } from '@orpc/server';
import { and, eq, inArray, isNull, ne } from 'drizzle-orm';

import { db } from '#/db/client';
import { member } from '#/db/schema/auth';
import { role } from '#/db/schema/role';
import { parseRoleKeys } from '../role/roleKeys';
import { fullAccessRoleKeys } from '../role/roleMembers';

/**
 * The checks every membership write shares. Each one protects the workspace
 * from a write that is valid on its face and leaves it worse off.
 */

/** Every key names a live role of this workspace. */
export const requireRoles = async (
  workspaceId: string,
  roleKeys: readonly string[],
): Promise<void> => {
  const found = new Set(
    (
      await db
        .select({ key: role.key })
        .from(role)
        .where(
          and(
            eq(role.workspaceId, workspaceId),
            inArray(role.key, [...roleKeys]),
            isNull(role.deletedAt),
          ),
        )
    ).map((row) => row.key),
  );
  const missing = roleKeys.filter((key) => !found.has(key));

  if (missing.length > 0) {
    throw new ORPCError('BAD_REQUEST', {
      message: `No role with key ${missing.join(', ')}`,
    });
  }
};

/**
 * Refuses a write that would leave no active member holding full access —
 * after which nobody could assign roles again, this person included. Twenty
 * refuses the same thing for its last admin.
 */
export const requireAnotherAdmin = async (
  workspaceId: string,
  memberId: string,
): Promise<void> => {
  const adminKeys = await fullAccessRoleKeys(workspaceId);
  const others = await db
    .select({ role: member.role })
    .from(member)
    .where(
      and(
        eq(member.organizationId, workspaceId),
        ne(member.id, memberId),
        isNull(member.deactivatedAt),
      ),
    );

  if (
    !others.some((row) =>
      parseRoleKeys(row.role).some((key) => adminKeys.has(key)),
    )
  ) {
    throw new ORPCError('CONFLICT', {
      message: 'The workspace needs at least one other active Admin first',
    });
  }
};

export const holdsFullAccess = async (
  workspaceId: string,
  roleKeys: readonly string[],
): Promise<boolean> => {
  const adminKeys = await fullAccessRoleKeys(workspaceId);

  return roleKeys.some((key) => adminKeys.has(key));
};

/**
 * An account's name and password are the person's, not the workspace's. When
 * the account also belongs to another workspace, this one's administrators may
 * not change them — otherwise an admin of one tenant could take over an account
 * in the next.
 */
export const requireSoleWorkspace = async (
  workspaceId: string,
  userId: string,
): Promise<void> => {
  const elsewhere = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(eq(member.userId, userId), ne(member.organizationId, workspaceId)),
    )
    .limit(1);

  if (elsewhere.length > 0) {
    throw new ORPCError('FORBIDDEN', {
      message:
        'This account also belongs to another workspace; only its owner can change it',
    });
  }
};
