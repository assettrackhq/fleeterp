import { index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

import {
  documentBillingColumns,
  documentLineColumns,
  documentPartyColumns,
  documentTotalColumns,
  orderedLineColumns,
} from './_document';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';
import { invoice } from './invoice';

/**
 * What takes back part or all of a posted invoice. A posted invoice is frozen,
 * so this is the only way to correct one: the credit note's lines say what is
 * taken back, and once posted its total comes off the invoice's balance.
 *
 * The customer and division are the invoice's, stamped when the note is
 * raised — a credit note for someone other than who was invoiced is a refund
 * to the wrong party.
 */
export const creditNote = pgTable(
  'credit_note',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    status: text({ enum: ['draft', 'posted'] })
      .notNull()
      .default('draft'),
    creditDate: instant(),
    ...documentPartyColumns,
    invoiceId: uuid()
      .notNull()
      .references(() => invoice.id, { onDelete: 'restrict' }),
    reason: text(),
    ...documentBillingColumns,
    ...documentTotalColumns,
    postedAt: instant(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index()
      .on(table.workspaceId, table.status, table.creditDate)
      .where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
    index().on(table.workspaceId, table.invoiceId).where(liveRows),
  ],
);

export const creditNoteLine = pgTable(
  'credit_note_line',
  {
    ...documentLineColumns,
    ...orderedLineColumns,
    documentId: uuid()
      .notNull()
      .references(() => creditNote.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.documentId).where(liveRows),
  ],
);
