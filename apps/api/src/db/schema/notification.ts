import { NOTIFICATION_KINDS } from '@fleeterp/contracts';
import { sql } from 'drizzle-orm';
import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core';

import { instant, tenantColumns } from './_shared';
import { user } from './auth';

/**
 * One member's in-app feed — the legacy `auth.user.notifications[]` and its
 * `/v1-notification/*` routes.
 *
 * Deliberately not a business object, like the activity log: no metadata row,
 * no list screen, no audit columns. A notification belongs to its recipient,
 * who reads it and clears it, and clearing deletes the row — there is nothing
 * in it the business needs back, because what it points at has its own
 * history.
 */
export const notification = pgTable(
  'notification',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    // A Better Auth user id, which is text. A person's feed goes with them.
    recipientId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: text({ enum: NOTIFICATION_KINDS }).notNull(),
    title: text().notNull(),
    body: text(),
    // What opening it shows: a record, or an object's list with no record.
    objectName: text(),
    recordId: uuid(),
    readAt: instant(),
    createdAt: instant().notNull().defaultNow(),
  },
  (table) => [
    // The feed is read newest first, a page at a time.
    index().on(table.workspaceId, table.recipientId, table.createdAt, table.id),
    // The bell's number is asked on every page, and only counts unread rows.
    index()
      .on(table.workspaceId, table.recipientId)
      .where(sql`read_at is null`),
  ],
);
