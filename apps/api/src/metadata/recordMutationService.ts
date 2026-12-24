import type {
  RecordCreateInput,
  RecordDeleteInput,
  RecordUpdateInput,
} from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { and, eq, inArray } from 'drizzle-orm';

import { db } from '#/db/client';
import { authorizeFileReferences } from '#/modules/attachment/authorizeFileReferences';
import { preserveAssignmentIds } from '#/modules/job-form/assignmentProtection';
import { recordActivityIn } from './activityService';
import { getObject } from './metadataService';
import { getTable } from './objectRegistry';
import { requireColumn } from './objectTable';
import { readScopeConditions, requireReadableRecord } from './readScope';
import { diffOf } from './recordDiff';
import {
  lockNumbering,
  reserveRecordNumbers,
  type Tx,
} from './recordNumbering';
import { getRecordRules, type WriteContext } from './recordRules';
import { missingRequiredLabels, parseValues } from './recordValues';
import { asReadRow, requireCurrent } from './recordWriteRow';
import { assertRelationsInWorkspace } from './relationLabels';
import type { AnyRow } from './row';

export const create = async (
  context: WriteContext,
  input: RecordCreateInput,
  transaction?: Tx,
): Promise<AnyRow> => {
  const { workspaceId, userId } = context;
  const object = await getObject(workspaceId, input.objectName);
  const table = getTable(object.tableName);
  const values = parseValues(object, input.values);
  await authorizeFileReferences(context, object, values);
  if (input.objectName === 'job-forms' && 'details' in values) {
    values.details = preserveAssignmentIds(undefined, values.details);
  }
  if (input.objectName === 'job-form-devices') {
    const parentId = values.jobFormId;
    if (typeof parentId === 'string') {
      await requireReadableRecord(context, 'job-forms', parentId);
    }
  }

  await assertRelationsInWorkspace(workspaceId, object, values);

  const rules = getRecordRules(object.namePlural);

  // Validation runs after the target row is locked inside the transaction, so
  // a concurrent writer cannot validate the same old balance or lifecycle.
  const write = async (tx: Tx): Promise<AnyRow> => {
    const stamped =
      rules?.beforeCreate === undefined
        ? {}
        : await rules.beforeCreate({ tx, object, values, context });

    // Checked after the rules, not before: a required column a rule derives is
    // still required, but the client is not the one who has to know it. A
    // document line does not carry a price until the contract has been read.
    const missing = missingRequiredLabels(object, { ...values, ...stamped });

    if (missing.length > 0) {
      throw new ORPCError('BAD_REQUEST', {
        message: `Missing required ${missing.length === 1 ? 'field' : 'fields'}: ${missing.join(', ')}`,
      });
    }

    // The number is read and written under one lock: two concurrent creates would
    // otherwise both read the same highest number and the second would fail on
    // the `(workspaceId, recordNumber)` unique constraint.
    await lockNumbering(tx, workspaceId, object.tableName);

    const [recordNumber] =
      (await reserveRecordNumbers(tx, object, table, workspaceId, 1)) ?? [];

    const rows = (await tx
      .insert(table)
      .values({
        ...values,
        ...stamped,
        ...(recordNumber === undefined ? {} : { recordNumber }),
        workspaceId,
        createdBy: userId,
        updatedBy: userId,
      } as never)
      .returning()) as AnyRow[];

    const [created] = rows;

    if (created === undefined) {
      throw new ORPCError('INTERNAL_SERVER_ERROR', {
        message: 'Insert returned no row',
      });
    }

    await rules?.afterWrite?.({ tx, object, rows, context });
    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName: object.namePlural,
        recordId: String(created.id),
        action: 'created',
        // A creation's "changes" are the values it was created with, read back
        // from the row so defaults the database filled in are in the history too.
        changes: diffOf(object, {}, created),
        actorId: userId,
      },
    ]);

    return created;
  };

  const created = await (transaction === undefined
    ? db.transaction(write)
    : write(transaction));

  return asReadRow(workspaceId, object, created);
};

export const update = async (
  context: WriteContext,
  input: RecordUpdateInput,
): Promise<AnyRow> => {
  const { workspaceId, userId } = context;
  const object = await getObject(workspaceId, input.objectName);
  const table = getTable(object.tableName);
  await requireReadableRecord(context, input.objectName, input.recordId);
  const values = parseValues(object, input.values);
  if (input.objectName === 'job-form-devices') {
    const parentId = values.jobFormId;
    if (typeof parentId === 'string') {
      await requireReadableRecord(context, 'job-forms', parentId);
    }
  }
  await assertRelationsInWorkspace(workspaceId, object, values);

  const [, updated] = await db.transaction(async (tx) => {
    // Lock before validating: every writer then checks the state left by the
    // previous one, rather than two writers both acting on the same old row.
    const current = await requireCurrent(
      tx,
      object,
      table,
      workspaceId,
      input.recordId,
    );
    await authorizeFileReferences(context, object, values, current);

    const rules = getRecordRules(object.namePlural);
    if (input.objectName === 'job-forms' && 'details' in values) {
      values.details = preserveAssignmentIds(
        current.details,
        values.details,
        context,
      );
    }
    if (
      input.objectName === 'job-forms' &&
      context.permissions.has('jobForm.myJobs') &&
      !context.permissions.has('jobForm.readAll') &&
      'technician' in values
    ) {
      throw new ORPCError('FORBIDDEN', {
        message:
          'Legacy technician names are read-only for assigned technicians',
      });
    }
    const stamped =
      rules?.beforeUpdate === undefined
        ? {}
        : await rules.beforeUpdate({ tx, object, current, values, context });

    const rows = (await tx
      .update(table)
      .set({ ...values, ...stamped, updatedBy: userId } as never)
      .where(
        and(
          ...readScopeConditions(object, workspaceId, context),
          eq(requireColumn(object, 'id'), input.recordId),
        ),
      )
      .returning()) as AnyRow[];

    const [updated] = rows;

    if (updated === undefined) {
      throw new ORPCError('NOT_FOUND', {
        message: `No ${object.labelSingular} with id ${input.recordId}`,
      });
    }

    await rules?.afterWrite?.({ tx, object, rows, context });

    const changes = diffOf(object, current, updated);

    // A write that changed nothing leaves no line: an ERP history filled with
    // "nothing happened" entries is one nobody reads.
    if (Object.keys(changes).length > 0) {
      await recordActivityIn(tx, [
        {
          workspaceId,
          objectName: object.namePlural,
          recordId: input.recordId,
          action: 'updated',
          changes,
          actorId: userId,
        },
      ]);
    }

    return [current, updated] as const;
  });

  return asReadRow(workspaceId, object, updated, context);
};

/**
 * Soft delete, matching the legacy system, which soft-deletes and relies on it:
 * asset types 7–11 are deleted and still referenced by historical rows.
 */
export const remove = async (
  context: WriteContext,
  input: RecordDeleteInput,
): Promise<{ deletedCount: number }> => {
  const { workspaceId, userId } = context;
  const object = await getObject(workspaceId, input.objectName);
  const table = getTable(object.tableName);
  const idColumn = requireColumn(object, 'id');
  const rules = getRecordRules(object.namePlural);

  const deleted = await db.transaction(async (tx) => {
    const current = (await tx
      .select()
      .from(table)
      .where(
        and(
          ...readScopeConditions(object, workspaceId, context),
          inArray(idColumn, input.recordIds),
        ),
      )) as AnyRow[];

    if (rules?.beforeDelete !== undefined) {
      for (const row of current) {
        await rules.beforeDelete({ tx, object, current: row, context });
      }
    }

    const rows = (await tx
      .update(table)
      .set({ deletedAt: new Date(), deletedBy: userId } as never)
      .where(
        and(
          ...readScopeConditions(object, workspaceId, context),
          inArray(idColumn, input.recordIds),
        ),
      )
      .returning()) as AnyRow[];

    // The rows are already soft-deleted here, so a document's totals recompute
    // over what is left — which is the point of deleting a line.
    await rules?.afterWrite?.({ tx, object, rows, context });

    await recordActivityIn(
      tx,
      rows.map((row) => ({
        workspaceId,
        objectName: object.namePlural,
        recordId: String(row.id),
        action: 'deleted' as const,
        actorId: userId,
      })),
    );

    return rows;
  });

  return { deletedCount: deleted.length };
};
