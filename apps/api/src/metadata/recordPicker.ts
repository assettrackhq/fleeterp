import type { PickerPage, RecordPickerQuery } from '@fleeterp/contracts';
import { asc, eq, inArray, type SQL } from 'drizzle-orm';

import { db } from '#/db/client';
import { buildSearchCondition, combine } from './filterBuilder';
import { getObject } from './metadataService';
import { getTable } from './objectRegistry';
import { getColumn } from './objectTable';
import { readScopeConditions } from './readScope';
import type { ActorContext } from './recordRules';

/**
 * Pickers get their own query and their own payload: an id, a label and one
 * hint. Serving the list payload into a dropdown would hand every field of a
 * record to anyone who can open a form.
 */
export const picker = async (
  workspaceId: string,
  query: RecordPickerQuery,
  actor?: ActorContext,
): Promise<PickerPage> => {
  const object = await getObject(workspaceId, query.objectName);
  const table = getTable(object.tableName);

  const labelColumn = getColumn(object, object.labelIdentifierFieldName);
  const idColumn = getColumn(object, 'id');
  const hintColumn = object.fields.some(
    (field) => field.name === 'recordNumber',
  )
    ? getColumn(object, 'recordNumber')
    : null;

  const conditions: (SQL | undefined)[] = readScopeConditions(
    object,
    workspaceId,
    actor,
  );

  // A scoped picker offers only the rows that belong with the value the form
  // already holds — a customer's divisions rather than every division in the
  // workspace. `getColumn` resolves the name through metadata, so the scope
  // cannot address a column the object does not declare.
  if (query.scope !== undefined && query.scope !== null) {
    conditions.push(
      eq(getColumn(object, query.scope.fieldName), query.scope.value),
    );
  }

  if (query.search !== undefined && query.search !== '') {
    // The record number is what a dispatcher actually types, so it is searched
    // alongside the label whenever the object carries one.
    conditions.push(
      buildSearchCondition(
        hintColumn === null ? [labelColumn] : [labelColumn, hintColumn],
        query.search,
      ),
    );
  }

  // Narrowing the query is a stronger guarantee than remembering to drop the
  // columns afterwards.
  const selection = {
    id: idColumn,
    label: labelColumn,
    ...(hintColumn === null ? {} : { hint: hintColumn }),
  };

  const rows = await db
    .select(selection)
    .from(table)
    .where(combine(conditions))
    .orderBy(asc(labelColumn))
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;

  // Already-selected ids are resolved separately so a chosen value still shows
  // its label when it falls outside the current search.
  const missingIds = query.selectedIds.filter(
    (id) => !page.some((row) => row.id === id),
  );

  const selectedRows =
    missingIds.length === 0
      ? []
      : await db
          .select(selection)
          .from(table)
          .where(
            combine([
              ...readScopeConditions(object, workspaceId, actor),
              inArray(idColumn, missingIds),
            ]),
          );

  const toOption = (row: { id: unknown; label: unknown; hint?: unknown }) => ({
    id: String(row.id),
    label: String(row.label ?? ''),
    hint: hintColumn === null ? null : String(row.hint ?? ''),
  });

  return {
    options: [...selectedRows, ...page].map(toOption),
    hasMore,
  };
};
