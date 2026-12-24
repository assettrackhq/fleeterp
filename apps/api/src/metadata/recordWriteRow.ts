import { ORPCError } from '@orpc/server';
import { and, eq } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';

import type { ObjectDefinition } from './metadataService';
import { requireColumn, scopeConditions } from './objectTable';
import { isAssignedOnly } from './readScope';
import type { Queryable } from './recordNumbering';
import type { ActorContext } from './recordRules';
import { resolveRelations } from './relationLabels';
import type { AnyRow } from './row';
import { toWireRow } from './wireRow';

/**
 * The row as it stands, for a rule that has to compare against it. Scoped and
 * soft-delete aware like every other read, so a rule can never be handed a row
 * from another workspace.
 */
export const requireCurrent = async (
  queryable: Queryable,
  object: ObjectDefinition,
  table: PgTable,
  workspaceId: string,
  recordId: string,
): Promise<AnyRow> => {
  const [current] = (await queryable
    .select()
    .from(table)
    .where(
      and(
        ...scopeConditions(object, workspaceId),
        eq(requireColumn(object, 'id'), recordId),
      ),
    )
    .limit(1)
    .for('update')) as AnyRow[];

  if (current === undefined) {
    throw new ORPCError('NOT_FOUND', {
      message: `No ${object.labelSingular} with id ${recordId}`,
    });
  }

  return current;
};

/**
 * The written row, in the shape a read would give it, so the client can put it
 * straight into the cache.
 */
export const asReadRow = async (
  workspaceId: string,
  object: ObjectDefinition,
  row: AnyRow,
  actor?: ActorContext,
): Promise<AnyRow> => {
  const [resolved] = await resolveRelations(workspaceId, object, [row]);
  const projected =
    object.namePlural === 'job-forms' && isAssignedOnly(actor)
      ? { ...(resolved ?? row), details: null }
      : (resolved ?? row);

  return toWireRow(object, projected);
};
