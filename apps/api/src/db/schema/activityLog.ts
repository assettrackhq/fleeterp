import { index, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { instant, tenantColumns } from './_shared';

/**
 * Who changed what, and to what.
 *
 * The legacy system keeps one (spatie's `activity_log`) and the business relies
 * on it: a job form that "should not have been raised" is deleted, and the log
 * is what says it existed. Deleting a record here is soft, so the row survives
 * too — but the log is what makes a *sequence* of edits readable.
 *
 * It is written by the generic mutation service, so every object is covered the
 * day it is added and no module can forget to log.
 *
 * Deliberately not a business object: there is no metadata row, no list screen
 * and no write path. It is append-only, and nothing in the application updates
 * or deletes a row.
 */
export const activityLog = pgTable(
  'activity_log',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    // The object's API name (`customers`), not its table — that is what the
    // client asks with, and it survives a table rename.
    objectName: text().notNull(),
    recordId: uuid().notNull(),
    action: text({
      enum: ['created', 'updated', 'deleted'],
    }).notNull(),
    /**
     * `{ fieldName: { from, to } }`, and only for the fields that actually
     * changed. A diff rather than a snapshot: a snapshot of every asset write
     * would store the whole row to record one status change, and reading a
     * history then means diffing it back.
     */
    changes: jsonb().notNull().default({}),
    // Better Auth generates its own ids as text (see `auth.ts`), and this
    // holds one — not a workspace uuid.
    actorId: text(),
    at: instant().notNull().defaultNow(),
  },
  (table) => [
    // A history panel reads one record, newest first. With `at` in the index
    // the page is the first 20 entries of a range scan; without it, every
    // entry that record ever had is read and sorted to return twenty.
    index().on(
      table.workspaceId,
      table.objectName,
      table.recordId,
      table.at.desc(),
    ),
    index().on(table.workspaceId, table.at),
  ],
);
