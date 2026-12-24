import { randomUUID } from 'node:crypto';

import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { auth } from '#/auth/auth';
import { db } from '#/db/client';
import { member, organization, user } from '#/db/schema/auth';
import {
  createMember,
  setMemberPassword,
  setMemberStatus,
  updateMember,
} from '#/modules/member/memberService';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
import {
  createRole,
  listRoles,
  removeRole,
  updateRole,
} from '#/modules/role/roleService';
import { createTestWorkspace, dropTestWorkspace } from '../helpers/workspace';

/**
 * Members and roles end to end: accounts made here are signed in to through
 * Better Auth itself, so "the password works" means a real sign-in succeeded,
 * and "deactivated" means a real one was refused.
 */
const run = randomUUID().slice(0, 8);
const emailOf = (name: string) => `${name}-${run}@members.test`;

const signIn = (email: string, password: string) =>
  auth.api.signInEmail({ body: { email, password } });

describe('members and roles', () => {
  let workspaceId: string;
  let otherWorkspaceId: string;
  let adminId: string;
  let adminUserId: string;
  let technicianId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    otherWorkspaceId = randomUUID();

    await db.insert(organization).values([
      { id: workspaceId, name: 'Members', slug: `members-${run}` },
      { id: otherWorkspaceId, name: 'Elsewhere', slug: `elsewhere-${run}` },
    ]);

    const admin = await createMember(workspaceId, {
      name: 'Ada Admin',
      email: emailOf('ada'),
      password: 'first-password',
      roleKeys: ['admin'],
    });
    const technician = await createMember(workspaceId, {
      name: 'Tom Technician',
      email: emailOf('tom'),
      password: 'tom-password',
      roleKeys: ['technician'],
    });

    adminId = admin.id;
    adminUserId = admin.userId;
    technicianId = technician.id;
  });

  afterAll(async () => {
    await db
      .delete(user)
      .where(inArray(user.email, [emailOf('ada'), emailOf('tom')]));
    await db
      .delete(organization)
      .where(inArray(organization.id, [workspaceId, otherWorkspaceId]));
    await dropTestWorkspace(workspaceId);
  });

  it('creates an account that signs in with the password it was given', async () => {
    const result = await signIn(emailOf('ada'), 'first-password');

    expect(result.user.email).toBe(emailOf('ada'));
  });

  it('refuses an e-mail that already has an account', async () => {
    await expect(
      createMember(workspaceId, {
        name: 'Ada again',
        email: emailOf('ada'),
        password: 'whatever-password',
        roleKeys: ['technician'],
      }),
    ).rejects.toThrow(/already exists/);
  });

  it('gives a technician job forms, and not invoices', async () => {
    const granted = await resolvePermissions(workspaceId, ['technician']);

    expect(granted.has('job-forms:update')).toBe(true);
    expect(granted.has('assets:read')).toBe(true);
    expect(granted.has('jobForm.changeStatus')).toBe(true);
    expect(granted.has('invoices:read')).toBe(false);
    expect(granted.has('jobForm.complete')).toBe(true);
  });

  it('lets an override take one object away from a role that reads all', async () => {
    const created = await createRole(workspaceId, adminUserId, {
      label: 'Auditor',
      description: null,
    });

    await updateRole(workspaceId, adminUserId, {
      roleId: created.id,
      label: 'Auditor',
      description: null,
      permissions: ['report.read'],
      recordActions: ['read'],
      objectPermissions: [{ objectName: 'invoices', actions: [] }],
    });

    const granted = await resolvePermissions(workspaceId, [created.key]);

    expect(granted.has('assets:read')).toBe(true);
    expect(granted.has('invoices:read')).toBe(false);
    expect(granted.has('report.read')).toBe(true);

    await removeRole(workspaceId, adminUserId, created.id);
    expect(
      (await listRoles(workspaceId)).map((role) => role.key),
    ).not.toContain(created.key);
  });

  it('keeps the built-in Admin role and any role someone holds', async () => {
    const roles = await listRoles(workspaceId);
    const admin = roles.find((role) => role.key === 'admin');
    const technician = roles.find((role) => role.key === 'technician');

    await expect(
      removeRole(workspaceId, adminUserId, String(admin?.id)),
    ).rejects.toThrow(/built in/);
    await expect(
      removeRole(workspaceId, adminUserId, String(technician?.id)),
    ).rejects.toThrow(/held by 1 member/);
  });

  it('will not demote or deactivate the last active Admin', async () => {
    await expect(
      updateMember(workspaceId, {
        memberId: adminId,
        name: 'Ada Admin',
        roleKeys: ['technician'],
      }),
    ).rejects.toThrow(/other active Admin/);
    await expect(
      setMemberStatus(workspaceId, randomUUID(), {
        memberId: adminId,
        isActive: false,
      }),
    ).rejects.toThrow(/other active Admin/);
  });

  it('locks a deactivated member out at sign-in, and lets them back', async () => {
    await setMemberStatus(workspaceId, adminUserId, {
      memberId: technicianId,
      isActive: false,
    });
    await expect(signIn(emailOf('tom'), 'tom-password')).rejects.toThrow(
      /create session/i,
    );

    await setMemberStatus(workspaceId, adminUserId, {
      memberId: technicianId,
      isActive: true,
    });
    await expect(signIn(emailOf('tom'), 'tom-password')).resolves.toBeDefined();
  });

  it('replaces a password', async () => {
    await setMemberPassword(workspaceId, {
      memberId: adminId,
      password: 'second-password',
    });

    await expect(signIn(emailOf('ada'), 'first-password')).rejects.toThrow(
      /invalid email or password/i,
    );
    await expect(
      signIn(emailOf('ada'), 'second-password'),
    ).resolves.toBeDefined();
  });

  it('will not change an account that also belongs to another workspace', async () => {
    const [technician] = await db
      .select({ userId: member.userId })
      .from(member)
      .where(eq(member.id, technicianId));

    await db.insert(member).values({
      id: randomUUID(),
      organizationId: otherWorkspaceId,
      userId: String(technician?.userId),
      role: 'admin',
    });

    await expect(
      setMemberPassword(workspaceId, {
        memberId: technicianId,
        password: 'taken-over',
      }),
    ).rejects.toThrow(/another workspace/);
    await expect(
      updateMember(workspaceId, {
        memberId: technicianId,
        name: 'Renamed',
        roleKeys: ['technician'],
      }),
    ).rejects.toThrow(/another workspace/);
  });
});
