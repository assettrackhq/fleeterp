import { index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

import {
  documentBillingColumns,
  documentLineColumns,
  documentPartyColumns,
  documentPeriodColumns,
  documentTotalColumns,
  orderedLineColumns,
} from './_document';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';

/**
 * A priced offer. 1,283 of them in the live system, 813 already invoiced.
 *
 * `invoiced` is a status the document reaches rather than a link back to the
 * invoice: the legacy `convert-invoice` action raises one and moves the quote,
 * but what it copies — and whether it can run twice — was not observable,
 * so no foreign key is claimed here.
 */
export const quotation = pgTable(
  'quotation',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    status: text({ enum: ['open', 'approved', 'invoiced', 'canceled'] })
      .notNull()
      .default('open'),
    quoteDate: instant(),
    ...documentPartyColumns,
    salesPerson: text(),
    description: text(),
    ...documentPeriodColumns,
    ...documentBillingColumns,
    ...documentTotalColumns,
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    // The list screen's default query is a status tab, newest first.
    index()
      .on(table.workspaceId, table.status, table.quoteDate)
      .where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
  ],
);

export const quotationLine = pgTable(
  'quotation_line',
  {
    ...documentLineColumns,
    ...orderedLineColumns,
    documentId: uuid()
      .notNull()
      .references(() => quotation.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.documentId).where(liveRows),
  ],
);
