import { ORPCError } from '@orpc/server';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '#/db/client';
import {
  type ActivityWrite,
  recordActivityIn,
} from '#/metadata/activityService';
import type { ObjectDefinition } from '#/metadata/metadataService';
import { getTable } from '#/metadata/objectRegistry';
import { requireColumn, scopeConditions } from '#/metadata/objectTable';
import { diffOf } from '#/metadata/recordDiff';
import {
  lockNumbering,
  reserveRecordNumbers,
} from '#/metadata/recordNumbering';
import type { WriteContext } from '#/metadata/recordRules';
import { getRecordRules } from '#/metadata/recordRules';
import { missingRequiredLabels } from '#/metadata/recordValues';
import type { AnyRow } from '#/metadata/row';
import type { PreparedImportRow } from './importTypes';

const CHUNK_SIZE = 500;
const TIME_LIMIT_MS = 50_000;
const chunks = <T>(values: T[]): T[][] =>
  Array.from({ length: Math.ceil(values.length / CHUNK_SIZE) }, (_, index) =>
    values.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
  );
const checkDeadline = (deadline: number) => {
  if (Date.now() > deadline)
    throw new Error('Import exceeded the 50 second time limit');
};

export const writeImportRows = async (
  context: WriteContext,
  object: ObjectDefinition,
  rows: PreparedImportRow[],
): Promise<{ createdCount: number; updatedCount: number }> => {
  const table = getTable(object.tableName);
  const rules = getRecordRules(object.namePlural);
  const creates = rows.filter((row) => row.existing === undefined);
  const updates = rows.filter((row) => row.existing !== undefined);
  const deadline = Date.now() + TIME_LIMIT_MS;

  return db.transaction(async (tx) => {
    await tx.execute(sql`set local statement_timeout = 55000`);
    await lockNumbering(tx, context.workspaceId, object.tableName);
    const recordNumbers = await reserveRecordNumbers(
      tx,
      object,
      table,
      context.workspaceId,
      creates.length,
    );
    let createdCount = 0;
    let updatedCount = 0;

    for (const [chunkIndex, chunk] of chunks(creates).entries()) {
      checkDeadline(deadline);
      const values: AnyRow[] = [];
      for (const [index, row] of chunk.entries()) {
        const stamped =
          (await rules?.beforeCreate?.({
            tx,
            object,
            values: row.values,
            context,
          })) ?? {};
        const missing = missingRequiredLabels(object, {
          ...row.values,
          ...stamped,
        });
        if (missing.length > 0)
          throw new ORPCError('BAD_REQUEST', {
            message: `Missing required fields: ${missing.join(', ')}`,
          });
        const recordNumber = recordNumbers?.[chunkIndex * CHUNK_SIZE + index];
        values.push({
          ...row.values,
          ...stamped,
          ...(recordNumber === undefined ? {} : { recordNumber }),
          workspaceId: context.workspaceId,
          createdBy: context.userId,
          updatedBy: context.userId,
        });
      }
      const inserted = (await tx
        .insert(table)
        .values(values as never)
        .returning()) as AnyRow[];
      await rules?.afterWrite?.({ tx, object, rows: inserted, context });
      await recordActivityIn(
        tx,
        inserted.map((record) => ({
          workspaceId: context.workspaceId,
          objectName: object.namePlural,
          recordId: String(record.id),
          action: 'created',
          changes: diffOf(object, {}, record),
          actorId: context.userId,
        })),
      );
      createdCount += inserted.length;
    }

    for (const row of updates) {
      checkDeadline(deadline);
      const current = row.existing;
      if (current === undefined) continue;
      const recordId = String(current.id);
      const stamped =
        (await rules?.beforeUpdate?.({
          tx,
          object,
          current,
          values: row.values,
          context,
        })) ?? {};
      const [updated] = (await tx
        .update(table)
        .set({ ...row.values, ...stamped, updatedBy: context.userId } as never)
        .where(
          and(
            ...scopeConditions(object, context.workspaceId),
            eq(requireColumn(object, 'id'), recordId),
          ),
        )
        .returning()) as AnyRow[];
      if (updated === undefined)
        throw new Error(`Record ${recordId} changed during import`);
      await rules?.afterWrite?.({ tx, object, rows: [updated], context });
      const changes = diffOf(object, current, updated);
      const entries: ActivityWrite[] =
        Object.keys(changes).length === 0
          ? []
          : [
              {
                workspaceId: context.workspaceId,
                objectName: object.namePlural,
                recordId,
                action: 'updated',
                changes,
                actorId: context.userId,
              },
            ];
      await recordActivityIn(tx, entries);
      updatedCount += 1;
    }
    return { createdCount, updatedCount };
  });
};
