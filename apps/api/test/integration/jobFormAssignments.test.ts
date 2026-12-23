import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#/db/client';
import { attachment } from '#/db/schema/attachment';
import { member, organization, user } from '#/db/schema/auth';
import { jobForm } from '#/db/schema/jobForm';
import { notification } from '#/db/schema/notification';
import { role } from '#/db/schema/role';
import { listActivity } from '#/metadata/activityService';
import { create, update } from '#/metadata/recordMutationService';
import { picker } from '#/metadata/recordPicker';
import type { WriteContext } from '#/metadata/recordRules';
import { getById, list } from '#/metadata/recordService';
import { canReadAttachment } from '#/modules/attachment/attachmentService';
import { exportRecords } from '#/modules/export/exportService';
import {
  assignJobForm,
  listAssignableMembers,
  listMyJobs,
} from '#/modules/job-form/assignment';
import { createMember, setMemberStatus } from '#/modules/member/memberService';
import { printRecord } from '#/modules/print/printService';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
import { seedRoles } from '#/modules/role/seedRoles';
import {
  makeAsset,
  makeAssetName,
  makeCustomer,
  makeJobForm,
} from '../helpers/fixtures';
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
  let unassignedId: string;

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
          details: {
            checklist: { preInspection: false },
            internalNote: 'dispatcher only',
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
    unassignedId = String((await makeJobForm(dispatcher)).id);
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
    expect(row.details).toMatchObject({ internalNote: 'dispatcher only' });
    const [stored] = await db
      .select({ details: jobForm.details })
      .from(jobForm)
      .where(eq(jobForm.id, assignedId));
    expect(stored?.details).toMatchObject({
      assigneeIds: [technicianMemberId, otherMemberId],
      checklist: { preInspection: false },
    });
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
  });

  it('scopes direct, picker, history and device reads by active membership', async () => {
    const assetNameId = (await makeAssetName(dispatcher)).id;
    const newAssetId = (await makeAsset(dispatcher, { assetNameId })).id;
    const deviceId = String(
      (
        await create(dispatcher, {
          objectName: 'job-form-devices',
          values: {
            jobFormId: assignedId,
            deviceAction: 'install',
            newAssetId,
            vehiclePosition: 'Dash',
          },
        })
      ).id,
    );
    const query = {
      objectName: 'job-forms',
      filters: [],
      sorts: [],
      limit: 10,
    };
    expect(
      (await list(workspaceId, query, technician)).records.map((row) => row.id),
    ).toEqual(expect.arrayContaining([assignedId, upcomingId]));
    await expect(
      getById(workspaceId, 'job-forms', unassignedId, technician),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(
      (
        await picker(
          workspaceId,
          {
            objectName: 'job-forms',
            selectedIds: [],
            limit: 10,
          },
          technician,
        )
      ).options.map((row) => row.id),
    ).toEqual(expect.arrayContaining([assignedId, upcomingId]));
    expect(
      (
        await listActivity(
          workspaceId,
          {
            objectName: 'job-forms',
            recordId: assignedId,
            limit: 10,
          },
          technician,
        )
      ).entries.length,
    ).toBeGreaterThan(0);
    expect(
      (
        await list(
          workspaceId,
          {
            objectName: 'job-form-devices',
            filters: [],
            sorts: [],
            limit: 10,
          },
          technician,
        )
      ).records.map((row) => row.id),
    ).toEqual([deviceId]);
    await db
      .update(jobForm)
      .set({ deletedAt: new Date() })
      .where(eq(jobForm.id, assignedId));
    expect(
      (
        await list(
          workspaceId,
          {
            objectName: 'job-form-devices',
            filters: [],
            sorts: [],
            limit: 10,
          },
          technician,
        )
      ).records,
    ).toEqual([]);
    await db
      .update(jobForm)
      .set({ deletedAt: null })
      .where(eq(jobForm.id, assignedId));
    // A distinct member id is not an alternate identity for an auth user.
    await expect(
      getById(workspaceId, 'job-forms', assignedId, {
        ...technician,
        userId: technicianMemberId,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    // Imported Better Auth users may genuinely share their member/user id.
    const legacyId = randomUUID();
    await db.insert(user).values({
      id: legacyId,
      name: 'Imported technician',
      email: `legacy-${run}@example.test`,
    });
    await db.insert(member).values({
      id: legacyId,
      organizationId: workspaceId,
      userId: legacyId,
      role: 'technician',
    });
    await assignJobForm(dispatcher, unassignedId, [legacyId]);
    expect(
      await getById(workspaceId, 'job-forms', unassignedId, {
        ...technician,
        userId: legacyId,
      }),
    ).toMatchObject({ id: unassignedId });
  });

  it('preserves assignment JSON during completion edits', async () => {
    const updated = await update(technician, {
      objectName: 'job-forms',
      recordId: assignedId,
      values: {
        details: {
          checklist: { preInspection: true },
          assigneeIds: 'not-an-array',
        },
        notes: 'Installation tested',
      },
    });
    expect(updated.details).toMatchObject({
      checklist: { preInspection: true },
      assigneeIds: [technicianMemberId, otherMemberId],
    });
    await expect(
      update(technician, {
        objectName: 'job-forms',
        recordId: assignedId,
        values: { technician: 'A name I typed' },
      }),
    ).rejects.toThrow('read-only');
    const legacyAdministrator = {
      ...dispatcher,
      permissions: new Set(['job-forms:read', 'job-forms:update']),
    };
    await update(legacyAdministrator, {
      objectName: 'job-forms',
      recordId: assignedId,
      values: { technician: 'Imported legacy administrator name' },
    });
    await update(dispatcher, {
      objectName: 'job-forms',
      recordId: assignedId,
      values: { technician: 'Legacy written name' },
    });
    await assignJobForm(dispatcher, assignedId, []);
    await expect(
      getById(workspaceId, 'job-forms', assignedId, technician),
    ).rejects.toThrow();
    await expect(
      update(technician, {
        objectName: 'job-forms',
        recordId: assignedId,
        values: { notes: 'not assigned' },
      }),
    ).rejects.toThrow();
  });

  it('limits exports, attachment downloads and prints to assigned jobs', async () => {
    const file = await exportRecords(
      workspaceId,
      {
        objectName: 'job-forms',
        format: 'csv',
        fieldNames: ['id'],
        filters: [],
        sorts: [],
      },
      technician,
    );
    const csv = await file.text();
    expect(csv).toContain(upcomingId);
    expect(csv).not.toContain(unassignedId);
    await expect(
      printRecord(technician, 'job-forms', unassignedId),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    const id = randomUUID();
    await db.insert(attachment).values({
      id,
      workspaceId,
      name: 'signature.png',
      mimeType: 'image/png',
      sizeBytes: 1,
      storageKey: `test/${id}`,
    });
    await update(dispatcher, {
      objectName: 'job-forms',
      recordId: unassignedId,
      values: {
        clientSignature: {
          id,
          name: 'signature.png',
          path: `/files/${id}`,
          mimeType: 'image/png',
          sizeBytes: 1,
        },
      },
    });
    expect(await canReadAttachment(technician, id)).toBe(false);
    expect(await canReadAttachment(dispatcher, id)).toBe(true);
  });

  it('accepts active same-workspace assignees without member administration', async () => {
    expect(
      (await listAssignableMembers(workspaceId)).map((row) => row.memberId),
    ).toEqual(expect.arrayContaining([technicianMemberId, otherMemberId]));
    await db
      .update(member)
      .set({ deactivatedAt: new Date() })
      .where(eq(member.id, otherMemberId));
    await expect(
      assignJobForm(dispatcher, upcomingId, [otherMemberId]),
    ).rejects.toThrow('active workspace member');
    expect(
      (await listAssignableMembers(workspaceId)).map((row) => row.memberId),
    ).not.toContain(otherMemberId);
    await setMemberStatus(workspaceId, technicianUserId, {
      memberId: otherMemberId,
      isActive: true,
    });
  });

  it('revokes access as soon as a member is deactivated', async () => {
    await setMemberStatus(workspaceId, dispatcher.userId, {
      memberId: technicianMemberId,
      isActive: false,
    });
    expect((await listMyJobs(technician, range)).items).toEqual([]);
    await expect(
      getById(workspaceId, 'job-forms', upcomingId, technician),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('grants completion but not sales or assignment capabilities', async () => {
    const granted = await resolvePermissions(workspaceId, ['technician']);
    expect(granted.has('jobForm.complete')).toBe(true);
    for (const forbidden of [
      'jobForm.assign',
      'jobForm.readAll',
      'sales.convert',
      'sales.post',
      'invoices:read',
      'products:read',
      'product-prices:read',
    ])
      expect(granted.has(forbidden)).toBe(false);
  });

  it('adds new capabilities to an existing custom technician role', async () => {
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
    expect(saved?.permissions).toEqual(
      expect.arrayContaining([
        'jobForm.print',
        'jobForm.myJobs',
        'jobForm.complete',
      ]),
    );
    expect(saved?.permissions).not.toContain('jobForm.assign');
  });
});
