import type { RecordPage, RecordQuery } from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { eq, type SQL } from 'drizzle-orm';

import { db } from '#/db/client';
import { afterCursor, cursorOrder, decodeCursor, encodeCursor } from './cursor';
import {
  buildFilterCondition,
  buildSearchCondition,
  combine,
} from './filterBuilder';
import { getField, getObject } from './metadataService';
import { getTable } from './objectRegistry';
import { getColumn, selectionFor } from './objectTable';
import { isAssignedOnly, readScopeConditions } from './readScope';
import type { ActorContext } from './recordRules';
import { resolveRelations } from './relationLabels';
import type { AnyRow } from './row';
import { toWireRows } from './wireRow';

type WireRows = Awaited<ReturnType<typeof resolveRelations>>;

const visibleRows = (
  object: Awaited<ReturnType<typeof getObject>>,
  rows: WireRows,
  actor?: ActorContext,
): WireRows =>
  object.namePlural === 'job-forms' && isAssignedOnly(actor)
    ? rows.map((row) => ({ ...row, details: null }))
    : rows;

export const list = async (
  workspaceId: string,
  query: RecordQuery,
  actor?: ActorContext,
): Promise<RecordPage> => {
  const object = await getObject(workspaceId, query.objectName);
  const table = getTable(object.tableName);

  const primarySort = query.sorts[0];
  const sortFieldName = primarySort?.fieldName ?? 'createdAt';
  const sortColumn = getColumn(object, sortFieldName);
  const isDescending = primarySort?.direction === 'desc';
  const idColumn = getColumn(object, 'id');

  // Which fields the search box looks at is a metadata flag, so making a new
  // column searchable is a row change rather than an edit here.
  const searchableColumns = object.fields
    .filter((field) => field.isSearchable)
    .map((field) => getColumn(object, field.name));

  const conditions: (SQL | undefined)[] = [
    ...readScopeConditions(object, workspaceId, actor),
    ...query.filters.map((filter) =>
      buildFilterCondition(
        getColumn(object, filter.fieldName),
        getField(object, filter.fieldName),
        filter,
      ),
    ),
  ];

  if (query.search !== undefined && query.search !== '') {
    conditions.push(buildSearchCondition(searchableColumns, query.search));
  }

  if (query.cursor !== undefined) {
    conditions.push(
      afterCursor(
        sortColumn,
        idColumn,
        decodeCursor(query.cursor),
        isDescending,
      ),
    );
  }

  // One row more than asked for: its presence is what says there is a next
  // page, without a second COUNT query on every scroll.
  const rows = (await db
    .select(selectionFor(object))
    .from(table)
    .where(combine(conditions))
    .orderBy(...cursorOrder(sortColumn, idColumn, isDescending))
    .limit(query.limit + 1)) as AnyRow[];

  const hasMore = rows.length > query.limit;
  const records = hasMore ? rows.slice(0, query.limit) : rows;
  const lastRecord = records.at(-1);

  return {
    records: toWireRows(
      object,
      visibleRows(
        object,
        await resolveRelations(workspaceId, object, records),
        actor,
      ),
    ),
    nextCursor:
      hasMore && lastRecord !== undefined
        ? encodeCursor({
            value: lastRecord[sortFieldName] ?? null,
            id: String(lastRecord.id),
          })
        : null,
    // Counting about 20,000 rows on every page request is the kind of query that
    // looks free until the table is indexed on something else. The list screen
    // shows "1–50 of many" until a count is explicitly requested.
    totalCount: records.length,
  };
};

export const getById = async (
  workspaceId: string,
  objectName: string,
  recordId: string,
  actor?: ActorContext,
): Promise<AnyRow> => {
  const object = await getObject(workspaceId, objectName);

  const rows = (await db
    .select(selectionFor(object))
    .from(getTable(object.tableName))
    .where(
      combine([
        ...readScopeConditions(object, workspaceId, actor),
        eq(getColumn(object, 'id'), recordId),
      ]),
    )
    .limit(1)) as AnyRow[];

  const record = rows[0];

  if (record === undefined) {
    throw new ORPCError('NOT_FOUND', {
      message: `No ${object.labelSingular} with id ${recordId}`,
    });
  }

  const [resolved] = await resolveRelations(workspaceId, object, [record]);

  return (
    toWireRows(object, visibleRows(object, [resolved ?? record], actor))[0] ??
    record
  );
};
