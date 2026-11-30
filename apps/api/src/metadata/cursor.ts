import { ORPCError } from '@orpc/server';
import { and, asc, eq, gt, isNull, lt, or, type SQL, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

/**
 * Where a page stopped: the value the rows are ordered by, plus the id.
 *
 * The value alone is never enough. Ten assets share a status and a hundred
 * activity entries written by one import share a timestamp to the millisecond,
 * so `status > 'active'` or `at < '…:12.000Z'` walks straight past every
 * member of the run that did not fit on the page. The id breaks the tie, which
 * is what makes `(value, id)` a total order — and every ORDER BY that reads a
 * cursor sorts on the same pair.
 */
export type Cursor = { value: unknown; id: string };

export const encodeCursor = (cursor: Cursor): string =>
  Buffer.from(JSON.stringify(cursor)).toString('base64url');

export const decodeCursor = (cursor: string): Cursor => {
  try {
    return JSON.parse(Buffer.from(cursor, 'base64url').toString()) as Cursor;
  } catch {
    throw new ORPCError('BAD_REQUEST', { message: 'Malformed cursor' });
  }
};

/**
 * The cursor value in the type the driver can bind.
 *
 * JSON has no date, so a timestamp leaves as a Date and comes back as the ISO
 * string it was written as — and drizzle's timestamp mapper calls
 * `toISOString()` on whatever it is handed. Since `createdAt` is the default
 * sort, that was a 500 on the second page of every list. `filterValues.ts`
 * answers the same question for filters.
 */
const boundaryValue = (sortColumn: AnyPgColumn, value: unknown): unknown =>
  sortColumn.dataType === 'date' && typeof value === 'string'
    ? new Date(value)
    : value;

/**
 * Everything ordered after the row the cursor names.
 *
 * Offset pagination over the legacy asset table (about 20,000 rows) shifts its window
 * whenever anyone edits a record mid-scroll, which silently duplicates and
 * skips rows. A keyset boundary cannot do that.
 *
 * Nulls are pinned last in both directions so the boundary has one shape: a
 * null sort value can only be followed by other null ones.
 */
export const afterCursor = (
  sortColumn: AnyPgColumn,
  idColumn: AnyPgColumn,
  cursor: Cursor,
  isDescending = false,
): SQL | undefined => {
  const value = boundaryValue(sortColumn, cursor.value);

  if (value === null) {
    return and(isNull(sortColumn), gt(idColumn, cursor.id));
  }

  return or(
    isDescending ? lt(sortColumn, value) : gt(sortColumn, value),
    isNull(sortColumn),
    and(eq(sortColumn, value), gt(idColumn, cursor.id)),
  );
};

/**
 * The ORDER BY that boundary assumes. Kept next to it, because a query that
 * sorted on anything else would page through a different sequence than the one
 * the cursor was cut from.
 */
export const cursorOrder = (
  sortColumn: AnyPgColumn,
  idColumn: AnyPgColumn,
  isDescending = false,
): SQL[] => [
  isDescending
    ? sql`${sortColumn} desc nulls last`
    : sql`${sortColumn} asc nulls last`,
  asc(idColumn),
];

/**
 * One page, from a query that asked for one row more than the page holds —
 * the extra row is how it knows there is a next page, without a count over
 * everything the query could return.
 */
export const keysetPage = <TRow>(
  rows: TRow[],
  limit: number,
  cursorOf: (last: TRow) => string,
): { rows: TRow[]; nextCursor: string | null } => {
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1);

  return {
    rows: page,
    nextCursor: hasMore && last !== undefined ? cursorOf(last) : null,
  };
};
