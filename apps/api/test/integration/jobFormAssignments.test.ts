import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#/db/client';
import { member, organization } from '#/db/schema/auth';
import { jobForm } from '#/db/schema/jobForm';
import { notification } from '#/db/schema/notification';
import { role } from '#/db/schema/role';
import { create } from '#/metadata/recordMutationService';
import type { WriteContext } from '#/metadata/recordRules';
import { getById } from '#/metadata/recordService';
import { assignJobForm, listMyJobs } from '#/modules/job-form/assignment';
import { createMember } from '#/modules/member/memberService';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
import { seedRoles } from '#/modules/role/seedRoles';
import { makeCustomer, makeJobForm } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const run = randomUUID().slice(0, 8);
const today = new Date().toISOString().slice(0, 10);
const range = {
  from: today,
  to: new Date(Date.now() + 1_209_600_000).toISOString().slice(0, 10),
};

describe('technician assignments', () => {
  let workspaceId: string;
  let dispatcher: WriteContext;
  let technician: WriteContext;
  let technicianMemberId: string;
  let otherMemberId: string;
  let technicianUserId: string;
  let assignedId: string;
  let upcomingId: string;
  let _unassignedId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    await db.insert(organization).values({
      id: workspaceId,
      name: 'Technicians',
      slug: `tech-${run}`,
    });
    dispatcher = writeContextFor(workspaceId, [
      'jobForm.assign',
      'jobForm.readAll',
      'jobForm.myJobs',
      'jobForm.changeStatus',
      'jobForm.complete',
      'jobForm.print',
      'record.export',
      'job-forms:read',
    ]);
    const person = await createMember(workspaceId, {
      name: 'Field technician',
      email: `tech-${run}@example.test`,
      password: 'irreversible-test-secret',
      roleKeys: ['technician'],
    });
    const other = await createMember(workspaceId, {
      name: 'Second technician',
      email: `second-${run}@example.test`,
      password: 'irreversible-test-secret',
      roleKeys: ['technician'],
    });
    technicianMemberId = person.id;
    otherMemberId = other.id;
    technicianUserId = person.userId;
    const permissions = await resolvePermissions(workspaceId, ['technician']);
    technician = {
      ...writeContextFor(workspaceId, [...permissions]),
      userId: technicianUserId,
    };

    const customerId = String(
      (
        await makeCustomer(dispatcher, {
          businessName: 'Site & customer',
          firstName: 'Ari',
          lastName: 'Kora',
          address: '14 Port Road',
          city: 'Lae',
          phone: '67567555512',
        })
      ).id,
    );
    await create(dispatcher, {
      objectName: 'customer-contacts',
      values: {
        customerId,
        name: 'Site contact',
        phone: '67570000001',
      },
    });
    assignedId = String(
      (
        await makeJobForm(dispatcher, {
          customerId,
          vehicleNo: 'BDK 401',
          technician: 'Legacy written name',
          checklists: { preInspection: false },
          details: {
            internalNote: 'dispatcher only',
            privateAmountMicros: 900_000,
            legacyChecklist: { diagnostic: true },
          },
        })
      ).id,
    );
    upcomingId = String(
      (
        await makeJobForm(dispatcher, {
          customerId,
          jobDate: new Date(Date.now() + 172_800_000)
            .toISOString()
            .slice(0, 10),
        })
      ).id,
    );
    const _unassignedId = String((await makeJobForm(dispatcher)).id);
    await makeJobForm(dispatcher, {
      customerId,
      jobDate: today,
      status: 'signed',
    });
    await assignJobForm(dispatcher, assignedId, [
      technicianMemberId,
      otherMemberId,
    ]);
    await assignJobForm(dispatcher, upcomingId, [technicianMemberId]);
  }, 30_000);

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
    await db.delete(organization).where(eq(organization.id, workspaceId));
  });

  it('keeps the legacy technician and checklist when members are assigned', async () => {
    const row = await getById(workspaceId, 'job-forms', assignedId, technician);
    expect(row.technician).toBe('Legacy written name');
    expect(row.details).toBeNull();
    expect(row.checklists).toEqual({ preInspection: false });
    const [stored] = await db
      .select({ details: jobForm.details, checklists: jobForm.checklists })
      .from(jobForm)
      .where(eq(jobForm.id, assignedId));
    expect(stored?.details).toMatchObject({
      assigneeIds: [technicianMemberId, otherMemberId],
      internalNote: 'dispatcher only',
      privateAmountMicros: 900_000,
      legacyChecklist: { diagnostic: true },
    });
    expect(stored?.checklists).toEqual({ preInspection: false });
    expect(stored?.details).not.toHaveProperty('checklist');
    await expect(assignJobForm(technician, assignedId, [])).rejects.toThrow();
  });

  it('notifies newly assigned auth users once', async () => {
    const rows = await db
      .select()
      .from(notification)
      .where(
        and(
          eq(notification.workspaceId, workspaceId),
          eq(notification.recordId, assignedId),
        ),
      );
    expect(rows.map((row) => row.recipientId).sort()).toEqual(
      [
        technicianUserId,
        (
          await db
            .select({ userId: member.userId })
            .from(member)
            .where(eq(member.id, otherMemberId))
        )[0]?.userId,
      ].sort(),
    );
    expect(rows[0]?.title).toContain('You have been assigned job');
    await assignJobForm(dispatcher, assignedId, [
      technicianMemberId,
      otherMemberId,
    ]);
    expect(
      (
        await db
          .select()
          .from(notification)
          .where(eq(notification.recordId, assignedId))
      ).length,
    ).toBe(rows.length);
  });

  it('shows only assigned visits in range with operational contact data', async () => {
    const result = await listMyJobs(technician, range);
    expect(result.items.map((job) => job.id).sort()).toEqual(
      [assignedId, upcomingId].sort(),
    );
    expect(result.items.find((job) => job.id === assignedId)).toMatchObject({
      address: '14 Port Road',
      city: 'Lae',
      phone: '67570000001',
      contactName: 'Site contact',
      vehicle: 'BDK 401',
      legacyTechnician: 'Legacy written name',
      statusLabel: 'Prepared',
      statusTone: 'pending',
    });
    expect(result.items[0]).not.toHaveProperty('details');
    await db
      .update(jobForm)
      .set({ jobDate: null })
      .where(eq(jobForm.id, assignedId));
    const unscheduled = await listMyJobs(technician, range);
    expect(unscheduled.items).toHaveLength(2);
    expect(
      unscheduled.items.find((item) => item.id === assignedId),
    ).toMatchObject({ jobDate: null });
    await db
      .update(jobForm)
      .set({ status: 'completed' })
      .where(eq(jobForm.id, assignedId));
    expect(
      (await listMyJobs(technician, range)).items.map((job) => job.id),
    ).toEqual([upcomingId]);
    await db
      .update(jobForm)
      .set({ status: 'prepared' })
      .where(eq(jobForm.id, assignedId));
  });

  it('grants completion but not sales or assignment capabilities', async () => {
    const granted = await resolvePermissions(workspaceId, ['technician']);
    expect(granted.has('jobForm.changeStatus')).toBe(true);
    expect(granted.has('jobForm.simulate')).toBe(false);
    expect(granted.has('jobForm.print')).toBe(false);
    for (const forbidden of [
      'jobForm.assign',
      'jobForm.readAll',
      'sim-cards:read',
      'sales.convert',
      'sales.post',
      'invoices:read',
      'products:read',
      'product-prices:read',
    ])
      expect(granted.has(forbidden)).toBe(false);
  });

  it('preserves custom permissions when seeding existing roles', async () => {
    await db
      .update(role)
      .set({ permissions: ['jobForm.print'] })
      .where(
        and(eq(role.workspaceId, workspaceId), eq(role.key, 'technician')),
      );
    await seedRoles(workspaceId);
    const [saved] = await db
      .select()
      .from(role)
      .where(
        and(eq(role.workspaceId, workspaceId), eq(role.key, 'technician')),
      );
    expect(saved?.permissions).toEqual(['jobForm.print']);
    await seedRoles(workspaceId);
    const [unchanged] = await db
      .select({ permissions: role.permissions })
      .from(role)
      .where(
        and(eq(role.workspaceId, workspaceId), eq(role.key, 'technician')),
      );
    expect(unchanged?.permissions).toEqual(['jobForm.print']);
  });
});
