import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { taskType } from '#/db/schema/taskType';
import { update } from '#/metadata/recordMutationService';
import { getById } from '#/metadata/recordService';
import { lookupId, makeJobForm as makeAnyJobForm } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('job form lifecycle', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  // "Other Task" acts on no asset, so these forms complete without one; what
  // completion writes is jobFormCompletion.test.ts.
  const makeJobForm = async (as: typeof context) =>
    makeAnyJobForm(as, {
      taskTypeId: await lookupId(workspaceId, taskType, 'Other Task'),
    });

  const moveTo = async (
    recordId: string,
    status: string,
    as = context,
  ): Promise<Record<string, unknown>> =>
    update(as, {
      objectName: 'job-forms',
      recordId,
      values: { status },
    });

  it('walks the lifecycle one step at a time', async () => {
    const form = await makeJobForm(context);
    const id = String(form.id);

    await moveTo(id, 'signed');
    await moveTo(id, 'programmed');
    const completed = await moveTo(id, 'completed');

    expect(completed.status).toBe('completed');
    // Completion stamps its own timestamp — the client never sends it.
    expect(completed.completedAt).not.toBeNull();
  });

  it('refuses to skip a step', async () => {
    const form = await makeJobForm(context);

    await expect(moveTo(String(form.id), 'completed')).rejects.toThrow(
      /cannot move straight to/i,
    );
  });

  it('allows one step back', async () => {
    const form = await makeJobForm(context);
    const id = String(form.id);

    await moveTo(id, 'signed');
    const back = await moveTo(id, 'prepared');

    expect(back.status).toBe('prepared');
  });

  it('freezes a completed form', async () => {
    const form = await makeJobForm(context);
    const id = String(form.id);

    await moveTo(id, 'signed');
    await moveTo(id, 'programmed');
    await moveTo(id, 'completed');

    await expect(
      update(context, {
        objectName: 'job-forms',
        recordId: id,
        values: { technician: 'Someone else' },
      }),
    ).rejects.toThrow(/closed record/i);
  });

  it('needs the completion permission to complete, not just the status one', async () => {
    const form = await makeJobForm(context);
    const id = String(form.id);

    await moveTo(id, 'signed');
    await moveTo(id, 'programmed');

    const withoutCompletion = writeContextFor(workspaceId, [
      'jobForm.changeStatus',
    ]);

    await expect(moveTo(id, 'completed', withoutCompletion)).rejects.toThrow(
      /may not move/i,
    );

    // And the record is untouched by the attempt.
    const unchanged = await getById(workspaceId, 'job-forms', id);

    expect(unchanged.status).toBe('programmed');
  });

  it('leaves a write that does not touch the status alone', async () => {
    const form = await makeJobForm(context);

    const updated = await update(context, {
      objectName: 'job-forms',
      recordId: String(form.id),
      values: { technician: 'Mark Kila' },
    });

    expect(updated.technician).toBe('Mark Kila');
  });
});
