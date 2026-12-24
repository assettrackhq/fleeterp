import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { db } from '#/db/client';
import { organization, user } from '#/db/schema/auth';
import { taskType } from '#/db/schema/taskType';
import { update } from '#/metadata/recordMutationService';
import { picker } from '#/metadata/recordPicker';
import type { WriteContext } from '#/metadata/recordRules';
import { getById } from '#/metadata/recordService';
import { assignJobForm } from '#/modules/job-form/assignment';
import { createMember } from '#/modules/member/memberService';
import { resolvePermissions } from '#/modules/role/resolvePermissions';
import { makeCustomer, makeJobForm } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const run = randomUUID().slice(0, 8);
const email = `lifecycle-${run}@example.test`;

describe('Technician assigned job lifecycle', () => {
  let workspaceId: string;
  let dispatcher: WriteContext;
  let technician: WriteContext;
  let technicianId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    await db.insert(organization).values({
      id: workspaceId,
      name: 'Lifecycle',
      slug: `lifecycle-${run}`,
    });
    dispatcher = writeContextFor(workspaceId, [
      'jobForm.assign',
      'jobForm.readAll',
      'jobForm.changeStatus',
      'jobForm.complete',
      'record.export',
    ]);
    const person = await createMember(workspaceId, {
      name: 'Field lifecycle technician',
      email,
      password: 'irreversible-test-secret',
      roleKeys: ['technician'],
    });
    technicianId = person.id;
    const permissions = await resolvePermissions(workspaceId, ['technician']);
    technician = {
      ...writeContextFor(workspaceId, [...permissions]),
      userId: person.userId,
    };
  });

  afterAll(async () => {
    await db.delete(user).where(eq(user.email, email));
    await dropTestWorkspace(workspaceId);
    await db.delete(organization).where(eq(organization.id, workspaceId));
  });

  it('opens assigned work, transitions through completion and loses reassigned access', async () => {
    const job = await makeJobForm(dispatcher, {
      customerId: (await makeCustomer(dispatcher)).id,
      technician: 'Legacy name',
    });
    await assignJobForm(dispatcher, String(job.id), [technicianId]);
    expect(
      await getById(workspaceId, 'job-forms', String(job.id), technician),
    ).toMatchObject({ recordNumber: job.recordNumber });
    const anotherJob = await makeJobForm(dispatcher);
    const options = await picker(
      workspaceId,
      {
        objectName: 'job-forms',
        selectedIds: [],
        limit: 40,
      },
      technician,
    );
    expect(options.options.map((item) => item.id)).toContain(job.id);
    expect(options.options.map((item) => item.id)).not.toContain(anotherJob.id);

    const taskTypeId = z.object({ id: z.string() }).parse(job.taskTypeId).id;
    await db
      .update(taskType)
      .set({ assetAction: 'none' })
      .where(eq(taskType.id, taskTypeId));
    for (const status of ['signed', 'programmed'] as const) {
      expect(
        await update(technician, {
          objectName: 'job-forms',
          recordId: String(job.id),
          values: { status },
        }),
      ).toMatchObject({ status });
    }
    const completed = await update(technician, {
      objectName: 'job-forms',
      recordId: String(job.id),
      values: {
        status: 'completed',
        checklists: { preInspection: true, afterInspection: true },
        notes: 'Completed from the field',
        authorizationName: 'Fleet installer',
        clientName: 'Site contact',
      },
    });
    expect(completed).toMatchObject({ status: 'completed' });
    expect(completed.checklists).toEqual({
      preInspection: true,
      afterInspection: true,
    });
    expect(completed.details).toBeNull();
    expect(
      await getById(workspaceId, 'job-forms', String(job.id), dispatcher),
    ).toMatchObject({
      technician: 'Legacy name',
      notes: 'Completed from the field',
    });
    await expect(assignJobForm(dispatcher, String(job.id), [])).rejects.toThrow(
      'A completed job cannot be reassigned',
    );
    await assignJobForm(dispatcher, String(anotherJob.id), [technicianId]);
    await assignJobForm(dispatcher, String(anotherJob.id), []);
    await expect(
      getById(workspaceId, 'job-forms', String(anotherJob.id), technician),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      update(technician, {
        objectName: 'job-forms',
        recordId: String(anotherJob.id),
        values: { notes: 'No longer assigned' },
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
