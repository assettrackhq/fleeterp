import type { JobFormAssignmentRow } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '#/db/client';
import { member, user } from '#/db/schema/auth';
import { jobForm } from '#/db/schema/jobForm';
import { recordActivityIn } from '#/metadata/activityService';
import type { WriteContext } from '#/metadata/recordRules';
import { notify } from '#/modules/notification/notify';
import { storedAssigneeIds } from './assignmentProtection';

export { listMyJobs } from './myJobsQuery';

const memberColumns = {
  memberId: member.id,
  userId: member.userId,
  name: user.name,
};

export async function assignJobForm(
  context: WriteContext,
  recordId: string,
  memberIds: string[],
): Promise<{ assignees: JobFormAssignmentRow[] }> {
  if (!context.permissions.has('jobForm.assign')) {
    throw new ORPCError('FORBIDDEN');
  }

  return db.transaction(async (tx) => {
    const form = await tx
      .select()
      .from(jobForm)
      .where(
        and(
          eq(jobForm.workspaceId, context.workspaceId),
          eq(jobForm.id, recordId),
          isNull(jobForm.deletedAt),
        ),
      )
      .for('update')
      .then((rows) => rows[0]);
    if (form === undefined) {
      throw new ORPCError('NOT_FOUND', { message: 'Job not found' });
    }
    if (form.status === 'completed') {
      throw new ORPCError('CONFLICT', {
        message: 'A completed job cannot be reassigned',
      });
    }

    const orderedIds = [...new Set(memberIds)];
    const rows =
      orderedIds.length === 0
        ? []
        : await tx
            .select(memberColumns)
            .from(member)
            .innerJoin(user, eq(user.id, member.userId))
            .where(
              and(
                eq(member.organizationId, context.workspaceId),
                inArray(member.id, orderedIds),
                isNull(member.deactivatedAt),
              ),
            );
    if (rows.length !== orderedIds.length) {
      throw new ORPCError('BAD_REQUEST', {
        message: 'Every assignee must be an active workspace member',
      });
    }

    const byMember = new Map(rows.map((row) => [row.memberId, row]));
    const assignees = orderedIds.flatMap((id) => {
      const row = byMember.get(id);
      return row === undefined ? [] : [row];
    });
    const oldIds = storedAssigneeIds(form.details);
    const assigneeIds = assignees.map((row) => row.memberId);

    if (!sameIds(oldIds, assigneeIds)) {
      const submitted =
        form.details !== null && typeof form.details === 'object'
          ? form.details
          : {};
      const details = { ...submitted, assigneeIds };
      await tx
        .update(jobForm)
        .set({ details, updatedAt: new Date(), updatedBy: context.userId })
        .where(
          and(
            eq(jobForm.workspaceId, context.workspaceId),
            eq(jobForm.id, recordId),
          ),
        );
      await recordActivityIn(tx, [
        {
          workspaceId: context.workspaceId,
          objectName: 'job-forms',
          recordId,
          action: 'updated',
          actorId: context.userId,
          changes: {
            details: { from: form.details, to: details },
          },
        },
      ]);

      const recipients = rows
        .filter((row) => !oldIds.includes(row.memberId))
        .map((row) => row.userId);
      await notify(tx, context.workspaceId, recipients, {
        kind: 'jobFormAssigned',
        title: `You have been assigned job ${form.recordNumber}`,
        body: [form.jobDate?.toISOString().slice(0, 10), form.vehicleNo]
          .filter(Boolean)
          .join(' · '),
        objectName: 'job-forms',
        recordId,
      });
    }
    return { assignees };
  });
}

const sameIds = (left: string[], right: string[]) =>
  left.length === right.length &&
  left.every((id, index) => id === right[index]);

export async function listJobAssignees(workspaceId: string, recordId: string) {
  const form = await db
    .select({ details: jobForm.details })
    .from(jobForm)
    .where(
      and(
        eq(jobForm.workspaceId, workspaceId),
        eq(jobForm.id, recordId),
        isNull(jobForm.deletedAt),
      ),
    )
    .then((rows) => rows[0]);
  if (form === undefined) {
    throw new ORPCError('NOT_FOUND', { message: 'Job not found' });
  }

  const ids = storedAssigneeIds(form.details);
  const assignees =
    ids.length === 0
      ? []
      : await db
          .select(memberColumns)
          .from(member)
          .innerJoin(user, eq(user.id, member.userId))
          .where(
            and(
              eq(member.organizationId, workspaceId),
              inArray(member.id, ids),
              isNull(member.deactivatedAt),
            ),
          );
  const byId = new Map(assignees.map((row) => [row.memberId, row]));
  return { assignees: ids.flatMap((id) => byId.get(id) ?? []) };
}

/** Only active colleagues: no Members administration permission is needed. */
export async function listAssignableMembers(workspaceId: string) {
  return db
    .select(memberColumns)
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(
      and(eq(member.organizationId, workspaceId), isNull(member.deactivatedAt)),
    )
    .orderBy(asc(user.name));
}
