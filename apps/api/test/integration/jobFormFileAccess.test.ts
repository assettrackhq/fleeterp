import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#/db/client';
import { attachment } from '#/db/schema/attachment';
import { member, organization } from '#/db/schema/auth';
import { jobForm } from '#/db/schema/jobForm';
import { create, update } from '#/metadata/recordMutationService';
import type { WriteContext } from '#/metadata/recordRules';
import { getById } from '#/metadata/recordService';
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
  it('preserves assignment JSON during completion edits', async () => {
    const updated = await update(technician, {
      objectName: 'job-forms',
      recordId: assignedId,
      values: {
        checklists: { preInspection: true },
        details: {
          checklist: { preInspection: true },
          assigneeIds: 'not-an-array',
        },
        notes: 'Installation tested',
      },
    });
    expect(updated.checklists).toEqual({ preInspection: true });
    const [stored] = await db
      .select({ details: jobForm.details })
      .from(jobForm)
      .where(eq(jobForm.id, assignedId));
    expect(stored?.details).toMatchObject({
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
    await expect(
      exportRecords(
        workspaceId,
        {
          objectName: 'job-forms',
          format: 'csv',
          fieldNames: ['id'],
          filters: [],
          sorts: [],
        },
        technician,
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      printRecord(technician, 'job-forms', unassignedId),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const id = randomUUID();
    await db.insert(attachment).values({
      id,
      workspaceId,
      name: 'signature.png',
      mimeType: 'image/png',
      sizeBytes: 1,
      storageKey: `test/${id}`,
      uploadedBy: dispatcher.userId,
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
    await setMemberStatus(workspaceId, dispatcher.userId, {
      memberId: technicianMemberId,
      isActive: true,
    });
  });

  it('accepts only same-workspace signatures and photos on an assigned job', async () => {
    await assignJobForm(dispatcher, assignedId, [
      technicianMemberId,
      otherMemberId,
    ]);
    const signatureId = randomUUID();
    const photoId = randomUUID();
    await db.insert(attachment).values([
      {
        id: signatureId,
        workspaceId,
        name: 'signature.png',
        mimeType: 'image/png',
        sizeBytes: 1,
        storageKey: `test/${signatureId}`,
        uploadedBy: technicianUserId,
      },
      {
        id: photoId,
        workspaceId,
        name: 'job-photo.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1,
        storageKey: `test/${photoId}`,
        uploadedBy: technicianUserId,
      },
    ]);
    const photo = {
      id: photoId,
      name: 'job-photo.jpg',
      path: `/files/${photoId}`,
      mimeType: 'image/jpeg',
      sizeBytes: 1,
    };
    const row = await update(technician, {
      objectName: 'job-forms',
      recordId: assignedId,
      values: {
        clientSignature: {
          id: signatureId,
          name: 'signature.png',
          path: `/files/${signatureId}`,
          mimeType: 'image/png',
          sizeBytes: 1,
        },
        photos: [photo],
      },
    });
    expect(row.photos).toEqual([photo]);
    expect(await canReadAttachment(technician, signatureId)).toBe(true);
    expect(await canReadAttachment(technician, photoId)).toBe(true);
    await update(technician, {
      objectName: 'job-forms',
      recordId: assignedId,
      values: { clientSignature: null, photos: [] },
    });
    await db
      .update(attachment)
      .set({ uploadedBy: dispatcher.userId })
      .where(eq(attachment.id, photoId));
    await expect(
      update(technician, {
        objectName: 'job-forms',
        recordId: assignedId,
        values: { photos: [photo] },
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
