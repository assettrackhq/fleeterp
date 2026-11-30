import { ORPCError } from '@orpc/server';
import { eq, isNull, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

import { getField, type ObjectDefinition } from './metadataService';
import { getTable } from './objectRegistry';

/**
 * How an object addresses its table.
 *
 * Reads and writes used to carry a copy of this each, which is how two
 * definitions of "this workspace's rows, not deleted" came to exist in one
 * codebase. There is one now, and every query goes through it.
 */
const columnsOf = (
  object: ObjectDefinition,
): Record<string, AnyPgColumn | undefined> =>
  getTable(object.tableName) as unknown as Record<
    string,
    AnyPgColumn | undefined
  >;

export const columnFor = (
  object: ObjectDefinition,
  fieldName: string,
): AnyPgColumn | undefined => columnsOf(object)[fieldName];

/**
 * A column by name, without asking metadata about it — for the bookkeeping
 * columns (`workspaceId`, `deletedAt`, `createdBy`) that every table carries
 * and no catalogue declares.
 */
export const requireColumn = (
  object: ObjectDefinition,
  fieldName: string,
): AnyPgColumn => {
  const column = columnFor(object, fieldName);

  if (column === undefined) {
    throw new ORPCError('BAD_REQUEST', {
      message: `Field "${fieldName}" has no column on ${object.tableName}`,
    });
  }

  return column;
};

/**
 * A column a client named. The field has to exist in metadata first, so an
 * unknown name is a 400 rather than an undefined column reference — and a
 * filter cannot address a column the object does not declare.
 */
export const getColumn = (
  object: ObjectDefinition,
  fieldName: string,
): AnyPgColumn => {
  getField(object, fieldName);

  return requireColumn(object, fieldName);
};

/**
 * The columns a record read returns: the ones the catalogue declares, and
 * nothing else.
 *
 * `select *` would also carry `workspaceId` and `deletedAt` to the browser —
 * bookkeeping the client has no use for and no business seeing — and would
 * widen every page by whatever a later migration adds.
 */
export const selectionFor = (
  object: ObjectDefinition,
): Record<string, AnyPgColumn> =>
  Object.fromEntries(
    object.fields.flatMap((field) => {
      const column = columnFor(object, field.name);

      return column === undefined ? [] : [[field.name, column] as const];
    }),
  );

/**
 * Tenant scope and soft delete, in one place.
 *
 * Every read and every write goes through here. A forgotten `workspaceId` is
 * then not a data leak waiting for a reviewer to catch — it is a missing
 * argument the compiler reports.
 */
export const scopeConditions = (
  object: ObjectDefinition,
  workspaceId: string,
): SQL[] => {
  const workspaceColumn = columnFor(object, 'workspaceId');
  const deletedAtColumn = columnFor(object, 'deletedAt');

  if (workspaceColumn === undefined || deletedAtColumn === undefined) {
    throw new Error(
      `Table ${object.tableName} is missing tenant or audit columns`,
    );
  }

  return [eq(workspaceColumn, workspaceId), isNull(deletedAtColumn)];
};
