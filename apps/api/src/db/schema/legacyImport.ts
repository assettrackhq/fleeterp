import { sql } from 'drizzle-orm';
import { pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';

import { instant, tenantColumns } from './_shared';

/**
 * Which v2 row each imported legacy row became. The import tool itself is not
 * part of this repository.
 *
 * The import is re-runnable — once for a rehearsal, again at cut-over with
 * whatever changed in between — so a legacy row has to find the record it
 * already made instead of making a second one. Legacy ids are integers per
 * legacy table, so `source` names the table they count in.
 *
 * Not a column on each business table: nothing but the import reads it, and
 * after cut-over the whole table can be dropped without touching a record.
 */
export const legacyImport = pgTable(
  'legacy_import',
  {
    ...tenantColumns,
    source: text().notNull(),
    legacyId: text().notNull(),
    recordId: uuid().notNull(),
    importedAt: instant().notNull().default(sql`now()`),
  },
  (table) => [
    primaryKey({
      columns: [table.workspaceId, table.source, table.legacyId],
    }),
  ],
);
