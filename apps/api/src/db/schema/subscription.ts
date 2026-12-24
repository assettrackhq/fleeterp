import {
  index,
  integer,
  pgTable,
  text,
  unique,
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
import { contract } from './contract';
import { jobForm } from './jobForm';

/**
 * The recurring charge that raises most of the invoices in the system.
 *
 * The legacy menu shows three modules — customer, reseller and sub company
 * subscriptions — with identical columns, identical forms and one shared number
 * sequence. They are one table here and three saved views, keyed by `party`.
 *
 * `nextRunAt` is the field the module turns on. The legacy form warns in prose
 * that reactivating a subscription without moving it forward bills the customer
 * for every period it was asleep; `modules/sales/subscriptionRun.ts` is what
 * bills it.
 *
 * `billingDay` is the day of the month the plan bills on, read off `nextRunAt`
 * whenever a person sets it. The run moves `nextRunAt` and leaves the day
 * alone, which is what brings a plan on the 31st back to the 31st after a
 * shorter month.
 */
export const subscription = pgTable(
  'subscription',
  {
    id: uuid().primaryKey().defaultRandom(),
    ...tenantColumns,
    recordNumber: text().notNull(),
    status: text({ enum: ['active', 'nonactive'] })
      .notNull()
      .default('active'),
    party: text({ enum: ['customer', 'reseller', 'sub_company'] })
      .notNull()
      .default('customer'),
    name: text().notNull(),
    ...documentPartyColumns,
    jobFormId: uuid().references(() => jobForm.id, { onDelete: 'set null' }),
    // The contract the plan was sold under; stamped with the customer's active
    // one when the subscription is created (modules/sales/rules.ts).
    contractId: uuid().references(() => contract.id, { onDelete: 'set null' }),
    interval: text({
      enum: [
        'daily',
        'weekly',
        'biweekly',
        'monthly',
        'bimonthly',
        'quarterly',
        'semiannually',
        'annually',
      ],
    })
      .notNull()
      .default('monthly'),
    lastRunAt: instant(),
    nextRunAt: instant().notNull(),
    billingDay: integer().notNull(),
    description: text(),
    // The months the next run bills, derived from `nextRunAt` and the interval
    // (modules/sales/billingPeriod.ts).
    ...documentPeriodColumns,
    ...documentBillingColumns,
    ...documentTotalColumns,
    ...auditColumns,
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.party, table.status).where(liveRows),
    // The run asks one question of this table: which active subscriptions are
    // due. It is the only query that must stay fast as the table grows.
    index()
      .on(table.workspaceId, table.status, table.nextRunAt)
      .where(liveRows),
    index().on(table.workspaceId, table.customerId).where(liveRows),
  ],
);

export const subscriptionLine = pgTable(
  'subscription_line',
  {
    ...documentLineColumns,
    ...orderedLineColumns,
    documentId: uuid()
      .notNull()
      .references(() => subscription.id, { onDelete: 'cascade' }),
  },
  (table) => [
    unique().on(table.workspaceId, table.recordNumber),
    index().on(table.workspaceId, table.createdAt, table.id).where(liveRows),
    index().on(table.workspaceId, table.documentId).where(liveRows),
  ],
);
