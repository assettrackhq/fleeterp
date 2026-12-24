import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#/db/client';
import { member, organization, user } from '#/db/schema/auth';
import { jobForm } from '#/db/schema/jobForm';
import { listActivity } from '#/metadata/activityService';
import { create } from '#/metadata/recordMutationService';
import { picker } from '#/metadata/recordPicker';
import type { WriteContext } from '#/metadata/recordRules';
import { getById, list } from '#/metadata/recordService';
import { assignJobForm } from '#/modules/job-form/assignment';
import { createMember } from '#/modules/member/memberService';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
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
const _range = {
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
    const history = await listActivity(
      workspaceId,
      {
        objectName: 'job-forms',
        recordId: assignedId,
        limit: 10,
      },
      technician,
    );
    expect(history.entries.length).toBeGreaterThan(0);
    expect(
      history.entries.every((entry) => !('details' in entry.changes)),
    ).toBe(true);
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
});
