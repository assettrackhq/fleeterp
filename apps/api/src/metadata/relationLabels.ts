import { ORPCError } from '@orpc/server';
import { inArray, sql } from 'drizzle-orm';

import { db } from '#/db/client';
import { combine } from './filterBuilder';
import { getObject, type ObjectDefinition } from './metadataService';
import { getTable } from './objectRegistry';
import { getColumn, scopeConditions } from './objectTable';
import type { AnyRow } from './row';

/**
 * What specific rows of one object are called, by id.
 *
 * A chip is an id and a label, so the query asks for an id and a label: reading
 * the whole target row to throw all but two columns away is how a customer list
 * ends up carrying every customer's address. Read through `scopeConditions`, so
 * a label cannot be carried out of its workspace.
 */
export const labelsFor = async (
  workspaceId: string,
  objectName: string,
  ids: string[],
): Promise<Map<string, string>> => {
  if (ids.length === 0) return new Map();

  const target = await getObject(workspaceId, objectName);
  // A label can be empty — an asset is called by the vehicle it is fitted to,
  // and one taken off has none — and an empty chip reads as "no value". The
  // record number is what the row is called when it has no name.
  const hasNumber = target.fields.some(
    (field) => field.name === 'recordNumber',
  );
  const rows = await db
    .select({
      id: getColumn(target, 'id'),
      label: getColumn(target, target.labelIdentifierFieldName),
      number: hasNumber ? getColumn(target, 'recordNumber') : sql`null`,
    })
    .from(getTable(target.tableName))
    .where(
      combine([
        ...scopeConditions(target, workspaceId),
        inArray(getColumn(target, 'id'), ids),
      ]),
    );

  return new Map(
    rows.map((row) => [String(row.id), String(row.label || row.number || '')]),
  );
};

/**
 * Turns foreign keys into `{ id, label }` chips.
 *
 * A list has to show "Coral Sea Logistics Pty Ltd", not
 * `86985740-b46c-4091-a659-723651b57e95`, and a client that resolved the label
 * itself would issue one request per row. This is two queries per page instead:
 * one for the rows, one per relation field for the labels they point at — and
 * the targets are read through `scopeConditions`, so a chip cannot carry a
 * label out of another workspace.
 */
export const resolveRelations = async (
  workspaceId: string,
  object: ObjectDefinition,
  rows: AnyRow[],
): Promise<AnyRow[]> => {
  const relationFields = object.fields.filter(
    (field) => field.type === 'RELATION_TO_ONE' && field.relation !== null,
  );

  if (relationFields.length === 0 || rows.length === 0) return rows;

  const lookups = await Promise.all(
    relationFields.map(async (field) => {
      const ids = [
        ...new Set(
          rows
            .map((row) => row[field.name])
            .filter((value): value is string => typeof value === 'string'),
        ),
      ];

      if (ids.length === 0 || field.relation === null) {
        return [field.name, new Map<string, string>()] as const;
      }

      return [
        field.name,
        await labelsFor(workspaceId, field.relation.targetObjectName, ids),
      ] as const;
    }),
  );

  const labelsByField = new Map(lookups);

  return rows.map((row) => {
    const resolved: AnyRow = { ...row };

    for (const field of relationFields) {
      const id = row[field.name];

      if (typeof id !== 'string') continue;

      const label = labelsByField.get(field.name)?.get(id);

      // A dangling reference keeps its id rather than disappearing: an empty
      // cell where a customer used to be hides the problem.
      resolved[field.name] = { id, label: label ?? id };
    }

    return resolved;
  });
};

/**
 * Refuses a write that points a relation at a row this workspace cannot see.
 * The id is only a uuid to the schema, and the foreign key alone does not know
 * about workspaces — without this, a record could reference another tenant's
 * customer and every report that joins on it would carry that row along.
 */
export const assertRelationsInWorkspace = async (
  workspaceId: string,
  object: ObjectDefinition,
  values: AnyRow,
): Promise<void> => {
  for (const field of object.fields) {
    const id = values[field.name];

    if (
      field.type !== 'RELATION_TO_ONE' ||
      field.relation === null ||
      typeof id !== 'string'
    ) {
      continue;
    }

    const found = await labelsFor(
      workspaceId,
      field.relation.targetObjectName,
      [id],
    );

    if (!found.has(id)) {
      throw new ORPCError('BAD_REQUEST', {
        message: `${field.label} points at a record that does not exist`,
        data: { field: field.name },
      });
    }
  }
};
