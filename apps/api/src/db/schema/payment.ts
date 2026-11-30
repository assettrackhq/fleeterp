import { index, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

import { auditColumns, instant, liveRows, tenantColumns } from './_shared';
import { customer } from './customer';
import { invoice } from './invoice';

export const PAYMENT_METHODS = [
  'bank_transfer',
  'cash',
  'cheque',
  'card',
  'other',
] as const;

/**
 * Money received against a posted invoice. An invoice's `paid` status is what
 * these add up to (modules/sales/invoiceBalance.ts), never a flag of its own.
 *
 * One payment settles one invoice. A customer paying three invoices with one
 * transfer is three rows with the same `reference`; allocating one receipt
 * across invoices is a ledger's job, and there is no ledger yet.
 *
 * `customerId` is the invoice's, stamped on create, so a customer's page lists
 * what it has paid without a join through its invoices.
 */
export const payment = pgTable(
  'payment',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    invoiceId: uuid()
      .notNull()
      .references(() => invoice.id, { onDelete: 'restrict' }),
    customerId: uuid()
      .notNull()
      .references(() => customer.id, { onDelete: 'restrict' }),
    paymentDate: instant().notNull(),
    amount: jsonb().notNull(),
    method: text({ enum: PAYMENT_METHODS }).notNull().default('bank_transfer'),
    reference: text(),
    notes: text(),
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.invoiceId).where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
    index().on(table.workspaceId, table.paymentDate).where(liveRows),
  ],
);
