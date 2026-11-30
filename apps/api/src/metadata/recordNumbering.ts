import { and, desc, eq, like, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';

import type { db } from '#/db/client';
import type { ObjectDefinition } from './metadataService';
import { requireColumn } from './objectTable';

const SEQUENCE_PATTERN = /\{seq:(\d+)\}/;

/**
 * Record numbers follow the pattern on the object — `TP-C{seq:6}` produces
 * TP-C000377, the scheme the live system already runs. Generating them from one
 * place replaces the per-controller logic the legacy system scatters.
 *
 * The next number is read from the highest existing one, which two concurrent
 * writers would both read. `lockNumbering` is what makes that safe, and every
 * caller takes it — posting a SIM batch numbers hundreds of rows at once, so it
 * asks for a block rather than calling this in a loop.
 */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Readable inside a transaction or outside one: the line rules price a line
 * before the write opens a transaction, the subscription run prices inside the
 * one that raises the invoice, and a print reads outside any.
 */
export type Queryable = Tx | typeof db;

/**
 * Serialises numbering per workspace and per table, for the length of the
 * transaction — so the lock is released whether the write commits or throws.
 *
 * Narrow on purpose: numbering a customer does not wait on numbering an asset,
 * and neither waits on another workspace.
 */
export const lockNumbering = async (
  tx: Tx,
  workspaceId: string,
  tableName: string,
): Promise<void> => {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`${workspaceId}:${tableName}`}, 0))`,
  );
};

export const reserveRecordNumbers = async (
  tx: Tx,
  object: ObjectDefinition,
  table: PgTable,
  workspaceId: string,
  count: number,
): Promise<string[] | undefined> => {
  const pattern = object.recordNumberPattern;

  if (pattern === null) return undefined;

  const match = SEQUENCE_PATTERN.exec(pattern);

  // A pattern with no sequence is a constant, and a constant cannot number a
  // block — the unique index would reject the second row.
  if (match?.[1] === undefined)
    return Array.from({ length: count }, () => pattern);

  const width = Number(match[1]);
  const prefix = pattern.slice(0, match.index);
  const suffix = pattern.slice(match.index + match[0].length);
  const column = requireColumn(object, 'recordNumber');

  const [highest] = (await tx
    .select({ recordNumber: column })
    .from(table)
    .where(
      and(
        eq(requireColumn(object, 'workspaceId'), workspaceId),
        like(column, `${prefix}%${suffix}`),
      ),
    )
    .orderBy(desc(column))
    .limit(1)) as { recordNumber: string | null }[];

  const previous = Number.parseInt(
    (highest?.recordNumber ?? '').slice(prefix.length, prefix.length + width),
    10,
  );
  const next = Number.isNaN(previous) ? 1 : previous + 1;

  return Array.from(
    { length: count },
    (_unused, offset) =>
      `${prefix}${String(next + offset).padStart(width, '0')}${suffix}`,
  );
};
