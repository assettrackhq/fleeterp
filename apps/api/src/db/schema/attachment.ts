import { index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { instant, tenantColumns } from './_shared';

/**
 * An uploaded file: job form photos and signatures, and anything a `FILES`
 * field holds.
 *
 * The row exists so that serving a file is an authorisation decision rather
 * than a path lookup — `GET /files/:id` reads this, checks the workspace
 * against the session, and only then touches the disk. A URL that could be
 * guessed into another tenant's folder is the failure this prevents.
 *
 * The blob itself is wherever `STORAGE_DRIVER` puts it; `storageKey` is that
 * driver's key, not a path the client ever sees.
 *
 * Nothing deletes a row: a file detached from a field is still the record of
 * what was attached to a job form on the day it was signed. Retention is
 * unspecified.
 */
export const attachment = pgTable(
  'attachment',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    name: text().notNull(),
    mimeType: text().notNull(),
    sizeBytes: integer().notNull(),
    storageKey: text().notNull(),
    uploadedBy: text(),
    createdAt: instant().notNull().defaultNow(),
  },
  (table) => [index().on(table.workspaceId, table.createdAt)],
);
