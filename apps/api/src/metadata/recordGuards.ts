import { ORPCError } from '@orpc/server';
import { and, eq } from 'drizzle-orm';

import { getObject, type ObjectDefinition } from './metadataService';
import { getTable } from './objectRegistry';
import { requireColumn, scopeConditions } from './objectTable';
import type { Queryable, Tx } from './recordNumbering';
import type { WriteContext } from './recordRules';
import type { AnyRow } from './row';

/**
 * What an action does before it acts: find the record, check the caller may do
 * this, check the record is in a state where it can be done.
 *
 * Every named action in the product — posting a SIM batch, converting a quote,
 * running a subscription — starts with the same three questions, so they are
 * asked in one place. The table is reached through `objectTable` rather than
 * imported, because the action is written against an object name and the
 * registry is what turns that into columns.
 */

export const requireRecord = async (
  tx: Queryable,
  workspaceId: string,
  objectName: string,
  recordId: string,
): Promise<{ object: ObjectDefinition; row: AnyRow }> => {
  const object = await getObject(workspaceId, objectName);

  const [row] = (await tx
    .select()
    .from(getTable(object.tableName))
    .where(
      and(
        ...scopeConditions(object, workspaceId),
        eq(requireColumn(object, 'id'), recordId),
      ),
    )
    .limit(1)) as AnyRow[];

  if (row === undefined) {
    throw new ORPCError('NOT_FOUND', {
      message: `No ${object.labelSingular} with id ${recordId}`,
    });
  }

  return { object, row };
};

export const requirePermission = (
  context: WriteContext,
  permission: string,
  action: string,
): void => {
  if (!context.permissions.has(permission)) {
    throw new ORPCError('FORBIDDEN', { message: `You may not ${action}` });
  }
};

/**
 * `expected` is a list because most transitions have more than one legal
 * starting point: a batch posts from `request` or `emailed`, an invoice posts
 * from `unposted` or `pending`.
 */
export const requireStatus = (
  row: AnyRow,
  expected: readonly string[],
  label: string,
): void => {
  if (!expected.includes(String(row.status))) {
    throw new ORPCError('CONFLICT', {
      message: `This ${label} is ${String(row.status)}, not ${expected.join(' or ')}.`,
    });
  }
};

export const requireText = (
  row: AnyRow,
  name: string,
  label: string,
): string => {
  const value = row[name];

  if (typeof value !== 'string' || value === '') {
    throw new ORPCError('BAD_REQUEST', {
      message: `${label} is needed before this batch can be posted`,
      data: { field: name },
    });
  }

  return value;
};

/**
 * Writes the record's own row inside the same transaction that did the work.
 *
 * The caller has already read the record through `requireRecord`, so the
 * workspace predicate here is not what makes the write safe; it is what keeps
 * every write in the codebase shaped the same way.
 */
export const updateRecord = async (
  tx: Tx,
  workspaceId: string,
  object: ObjectDefinition,
  recordId: string,
  values: AnyRow,
): Promise<void> => {
  await tx
    .update(getTable(object.tableName))
    .set(values as never)
    .where(
      and(
        ...scopeConditions(object, workspaceId),
        eq(requireColumn(object, 'id'), recordId),
      ),
    );
};
