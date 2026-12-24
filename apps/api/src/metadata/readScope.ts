import { ORPCError } from '@orpc/server';
import { and, eq, isNull, type SQL, sql } from 'drizzle-orm';
import { db } from '#/db/client';
import { member } from '#/db/schema/auth';
import { jobForm } from '#/db/schema/jobForm';
import { jobFormDevice } from '#/db/schema/jobFormDevice';
import { getObject, type ObjectDefinition } from './metadataService';
import { scopeConditions } from './objectTable';
import type { ActorContext } from './recordRules';

/** Resolve an auth user to its active member id, including legacy equal ids. */
const assignedTo = (userId: string): SQL => sql`
  exists (select 1 from ${member} m
    where m.organization_id = ${jobForm.workspaceId}::text
      and (m.user_id = ${userId} or (m.id::text = ${userId} and m.user_id = m.id::text))
      and m.deactivated_at is null
      and (coalesce(${jobForm.details}, '{}'::jsonb) -> 'assigneeIds') @> jsonb_build_array(m.id))`;

export const isAssignedOnly = (actor?: ActorContext): boolean =>
  actor?.permissions.has('jobForm.myJobs') === true &&
  actor.permissions.has('job-forms:read') &&
  !actor.permissions.has('jobForm.readAll');

const hasJobFormScope = (actor?: ActorContext) =>
  actor?.permissions.has('jobForm.readAll') === true || isAssignedOnly(actor);

const needsAssignments = (object: ObjectDefinition, actor?: ActorContext) =>
  hasJobFormScope(actor) &&
  actor?.permissions.has('jobForm.readAll') === false &&
  (object.namePlural === 'job-forms' ||
    object.namePlural === 'job-form-devices');

/** This condition is shared by lists, direct reads, exports and nested reads. */
export const readScopeConditions = (
  object: ObjectDefinition,
  workspaceId: string,
  actor?: ActorContext,
): SQL[] => {
  const conditions = scopeConditions(object, workspaceId);
  if (!needsAssignments(object, actor) || actor === undefined)
    return conditions;
  if (object.namePlural === 'job-forms')
    return [...conditions, assignedTo(actor.userId)];

  return [
    ...conditions,
    sql`exists (select 1 from ${jobForm} where ${and(
      eq(jobForm.id, jobFormDevice.jobFormId),
      eq(jobForm.workspaceId, workspaceId),
      isNull(jobForm.deletedAt),
      assignedTo(actor.userId),
    )})`,
  ];
};

/** Unassigned records look absent, without leaking their existence. */
export const requireReadableRecord = async (
  actor: ActorContext,
  objectName: string,
  recordId: string,
): Promise<void> => {
  if (
    (objectName !== 'job-forms' && objectName !== 'job-form-devices') ||
    actor.permissions.has('jobForm.readAll') ||
    !hasJobFormScope(actor)
  ) {
    return;
  }
  const object = await getObject(actor.workspaceId, objectName);
  const idColumn = objectName === 'job-forms' ? jobForm.id : jobFormDevice.id;
  const table = objectName === 'job-forms' ? jobForm : jobFormDevice;
  const [record] = await db
    .select({ id: idColumn })
    .from(table)
    .where(
      and(
        ...readScopeConditions(object, actor.workspaceId, actor),
        eq(idColumn, recordId),
      ),
    )
    .limit(1);
  if (record === undefined) {
    throw new ORPCError('NOT_FOUND', { message: 'Record not found' });
  }
};
