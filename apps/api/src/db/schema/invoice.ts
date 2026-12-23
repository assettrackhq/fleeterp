import type { PaymentReminderEntry } from '@fleeterp/contracts';
import {
  index,
  jsonb,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import {
  documentBillingColumns,
  documentLineColumns,
  documentPartyColumns,
  documentPeriodColumns,
  documentTotalColumns,
  orderedLineColumns,
} from './_document';
import { auditColumns, instant, liveRows, tenantColumns } from './_shared';
import { jobForm } from './jobForm';
import { quotation } from './quotation';
import { subscription } from './subscription';

/**
 * The document the money is asked for with — 1,741 in the live system.
 *
 * The five statuses are two lifecycles in one column: `unposted → pending →
 * posted` is bookkeeping, `paid` is a fact about a bank account. They stay one
 * field because that is the tab bar the business reads.
 *
 * `quotationId` and `subscriptionId` say where the invoice came from. Both are
 * nullable and both are `set null`: an invoice raised by a run outlives the
 * subscription that raised it, and deleting the source must never take the
 * money document with it.
 */
export const invoice = pgTable(
  'invoice',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    status: text({
      enum: ['unposted', 'pending', 'posted', 'paid', 'canceled'],
    })
      .notNull()
      .default('unposted'),
    invoiceDate: instant(),
    // Invoice date plus the customer's payment term, stamped on write: the
    // term can change later, and a sent invoice keeps the date it was sent with.
    dueDate: instant(),
    ...documentPartyColumns,
    name: text(),
    poNumber: text(),
    jobFormId: uuid().references(() => jobForm.id, { onDelete: 'set null' }),
    // What raised this invoice, when something did. At most one is set: a
    // quotation is converted once, a run bills one subscription.
    quotationId: uuid().references(() => quotation.id, {
      onDelete: 'set null',
    }),
    subscriptionId: uuid().references(() => subscription.id, {
      onDelete: 'set null',
    }),
    description: text(),
    ...documentPeriodColumns,
    ...documentBillingColumns,
    ...documentTotalColumns,
    // What the payments and posted credit notes add up to, and what is left.
    // Written by `settleInvoice` from the posting on; a draft owes nothing yet.
    amountPaid: jsonb(),
    amountCredited: jsonb(),
    balanceDue: jsonb(),
    // Claimed offsets make scheduler re-runs and overlapping workers idempotent.
    paymentReminders: jsonb()
      .$type<PaymentReminderEntry[]>()
      .notNull()
      .default([]),
    postedAt: instant(),
    paidAt: instant(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index()
      .on(table.workspaceId, table.status, table.invoiceDate)
      .where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
    // "What is overdue" is the question this module exists to answer.
    index().on(table.workspaceId, table.dueDate).where(liveRows),
    // A source converts once; nullable foreign keys still allow unrelated
    // manual invoices, and daily runs share a billing month but not a run date.
    uniqueIndex().on(table.workspaceId, table.jobFormId).where(liveRows),
    uniqueIndex().on(table.workspaceId, table.quotationId).where(liveRows),
    index().on(table.workspaceId, table.subscriptionId).where(liveRows),
    uniqueIndex()
      .on(table.workspaceId, table.subscriptionId, table.invoiceDate)
      .where(liveRows),
  ],
);

export const invoiceLine = pgTable(
  'invoice_line',
  {
    ...documentLineColumns,
    ...orderedLineColumns,
    documentId: uuid()
      .notNull()
      .references(() => invoice.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.documentId).where(liveRows),
  ],
);
