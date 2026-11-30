import { index, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

import {
  documentLineColumns,
  documentPartyColumns,
  documentPeriodColumns,
} from './_document';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';

/**
 * What a customer has agreed may be charged, and at what rate.
 *
 * Its lines carry no quantity and no amount — a contract prices what may be
 * sold, it does not order any of it — which is why `contract_line` takes the
 * shared line columns without `orderedLineColumns`.
 */
export const contract = pgTable(
  'contract',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    status: text({
      enum: ['new', 'active', 'pending', 'expired', 'canceled'],
    })
      .notNull()
      .default('new'),
    name: text().notNull(),
    ...documentPartyColumns,
    startDate: instant(),
    endDate: instant(),
    contractReference: text(),
    description: text(),
    ...documentPeriodColumns,
    // FILES values are file descriptors, so the column is JSONB.
    attachments: jsonb(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.status, table.endDate).where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
  ],
);

export const contractLine = pgTable(
  'contract_line',
  {
    ...documentLineColumns,
    documentId: uuid()
      .notNull()
      .references(() => contract.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.documentId).where(liveRows),
    // Pricing asks this table one question — what rate has this customer
    // agreed for this product — and asks it per line of every document.
    index().on(table.workspaceId, table.productId).where(liveRows),
  ],
);
