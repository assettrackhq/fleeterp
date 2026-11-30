import { randomUUID } from 'node:crypto';

import type { Member, MemberCreate, MemberUpdate } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { and, asc, eq } from 'drizzle-orm';

import { createPasswordAccount, resetAccountPassword } from '#/auth/accounts';
import { db } from '#/db/client';
import { member, session, user } from '#/db/schema/auth';
import { formatRoleKeys, parseRoleKeys } from '../role/roleKeys';
import {
  holdsFullAccess,
  requireAnotherAdmin,
  requireRoles,
  requireSoleWorkspace,
} from './memberGuards';

/**
 * The Members screen: the legacy *Create User*, *Edit*, *Change Password* and
 * the Active/Nonactive status, scoped to one workspace. What a role grants is
 * the role service's business; this one decides who holds which.
 */
const columns = {
  id: member.id,
  userId: member.userId,
  role: member.role,
  deactivatedAt: member.deactivatedAt,
  createdAt: member.createdAt,
  name: user.name,
  email: user.email,
};

const select = () =>
  db.select(columns).from(member).innerJoin(user, eq(user.id, member.userId));

const toMember = (row: Awaited<ReturnType<typeof select>>[number]): Member => ({
  id: row.id,
  userId: row.userId,
  name: row.name,
  email: row.email,
  roleKeys: parseRoleKeys(row.role),
  isActive: row.deactivatedAt === null,
  joinedAt: row.createdAt.toISOString(),
});

export const listMembers = async (workspaceId: string): Promise<Member[]> =>
  (
    await select()
      .where(eq(member.organizationId, workspaceId))
      .orderBy(asc(user.name))
  ).map(toMember);

const getMember = async (
  workspaceId: string,
  memberId: string,
): Promise<Member> => {
  const [row] = await select().where(
    and(eq(member.organizationId, workspaceId), eq(member.id, memberId)),
  );

  if (row === undefined) {
    throw new ORPCError('NOT_FOUND', { message: 'No such member' });
  }

  return toMember(row);
};

export const createMember = async (
  workspaceId: string,
  input: MemberCreate,
): Promise<Member> => {
  await requireRoles(workspaceId, input.roleKeys);

  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, input.email));

  // note: an account that exists already — in another workspace — cannot be
  // added here, because its password is not this workspace's to set. That
  // needs an invitation it accepts.
  if (existing !== undefined) {
    throw new ORPCError('CONFLICT', {
      message: `An account for ${input.email} already exists`,
    });
  }

  const account = await createPasswordAccount(input);
  const [created] = await db
    .insert(member)
    .values({
      id: randomUUID(),
      organizationId: workspaceId,
      userId: account.id,
      role: formatRoleKeys(input.roleKeys),
    })
    .returning({ id: member.id });

  if (created === undefined) throw new ORPCError('INTERNAL_SERVER_ERROR');

  return getMember(workspaceId, created.id);
};

export const updateMember = async (
  workspaceId: string,
  input: MemberUpdate,
): Promise<Member> => {
  const current = await getMember(workspaceId, input.memberId);

  await requireRoles(workspaceId, input.roleKeys);

  if (
    current.isActive &&
    (await holdsFullAccess(workspaceId, current.roleKeys)) &&
    !(await holdsFullAccess(workspaceId, input.roleKeys))
  ) {
    await requireAnotherAdmin(workspaceId, current.id);
  }

  if (input.name !== current.name) {
    await requireSoleWorkspace(workspaceId, current.userId);
    await db
      .update(user)
      .set({ name: input.name })
      .where(eq(user.id, current.userId));
  }

  await db
    .update(member)
    .set({ role: formatRoleKeys(input.roleKeys) })
    .where(eq(member.id, current.id));

  return getMember(workspaceId, current.id);
};

export const setMemberStatus = async (
  workspaceId: string,
  actorUserId: string,
  input: { memberId: string; isActive: boolean },
): Promise<Member> => {
  const current = await getMember(workspaceId, input.memberId);

  if (!input.isActive && current.userId === actorUserId) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'You cannot deactivate yourself',
    });
  }

  if (
    !input.isActive &&
    (await holdsFullAccess(workspaceId, current.roleKeys))
  ) {
    await requireAnotherAdmin(workspaceId, current.id);
  }

  await db
    .update(member)
    .set({ deactivatedAt: input.isActive ? null : new Date() })
    .where(eq(member.id, current.id));

  // The membership check on every request is what locks them out; this only
  // stops their open sessions from lingering in the list.
  if (!input.isActive) {
    await db
      .delete(session)
      .where(
        and(
          eq(session.userId, current.userId),
          eq(session.activeOrganizationId, workspaceId),
        ),
      );
  }

  return getMember(workspaceId, current.id);
};

export const setMemberPassword = async (
  workspaceId: string,
  input: { memberId: string; password: string },
): Promise<void> => {
  const current = await getMember(workspaceId, input.memberId);

  await requireSoleWorkspace(workspaceId, current.userId);
  await resetAccountPassword(current.userId, input.password);
};
