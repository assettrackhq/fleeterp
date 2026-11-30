import { sql } from 'drizzle-orm';
import { timestamp, uuid } from 'drizzle-orm/pg-core';

// Every business table carries the tenant key and the same audit trail.
// Declared once so no table can quietly omit them.
export const tenantColumns = {
  workspaceId: uuid().notNull(),
};

/**
 * The predicate every index that serves a read is built over.
 *
 * `scopeConditions()` puts `deleted_at is null` on every read, so a partial
 * index carrying only the live rows is still usable by all of them — and is
 * smaller than one that also indexes rows nobody can query.
 */
export const liveRows = sql`deleted_at is null`;

/**
 * A moment in time, at the precision the application can represent.
 *
 * Postgres keeps microseconds; a JavaScript `Date` holds milliseconds. A
 * timestamp read out of the database is therefore already truncated, so a
 * keyset cursor built from one lands *before* the row it names and reads that
 * row again on the next page. Storing at millisecond precision makes the round
 * trip exact.
 */
export const instant = () => timestamp({ withTimezone: true, precision: 3 });

export const auditColumns = {
  createdAt: instant().notNull().default(sql`now()`),
  createdBy: uuid(),
  updatedAt: instant()
    .notNull()
    .default(sql`now()`)
    .$onUpdate(() => new Date()),
  updatedBy: uuid(),
  deletedAt: instant(),
  deletedBy: uuid(),
};
