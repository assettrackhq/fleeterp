import { and, eq, type SQL, sql } from 'drizzle-orm';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import { invoice } from '#/db/schema/invoice';
import { decodeCursor, encodeCursor, keysetPage } from '#/metadata/cursor';
import type { ReportDefinition } from '#/modules/report/registry';
import {
  daysOverdue,
  microsOf,
  moneySum,
  openReceivables,
} from './receivables';

const balance = microsOf(invoice.balanceDue);

// The buckets every aged-debtors report uses: thirty-day steps from the due
// date, with everything past ninety days in one.
const BUCKETS = [
  { as: 'notYetDue', label: 'Not yet due', where: sql`${daysOverdue} <= 0` },
  {
    as: 'days1To30',
    label: '1–30 days',
    where: sql`${daysOverdue} between 1 and 30`,
  },
  {
    as: 'days31To60',
    label: '31–60 days',
    where: sql`${daysOverdue} between 31 and 60`,
  },
  {
    as: 'days61To90',
    label: '61–90 days',
    where: sql`${daysOverdue} between 61 and 90`,
  },
  { as: 'over90Days', label: 'Over 90 days', where: sql`${daysOverdue} > 90` },
] as const;

/** A row is customer × currency, so the keyset boundary names both. */
type AgingCursor = { value: { name: string; currency: string }; id: string };

const decodeAgingCursor = (cursor: string): AgingCursor => {
  const decoded = decodeCursor(cursor);
  const value = decoded.value as { name?: unknown; currency?: unknown };

  if (typeof value?.name !== 'string' || typeof value?.currency !== 'string') {
    throw new Error('Malformed cursor');
  }

  return {
    value: { name: value.name, currency: value.currency },
    id: decoded.id,
  };
};

/**
 * **Decided, not observed.** The legacy system's finance reports sat
 * behind permissions the audit account did not hold. This is the aged-debtors
 * report every ledger has: one row per customer and currency, what they owe
 * split by how long it has been due.
 *
 * A customer invoiced in two currencies gets a row for each: a single total
 * would add euros to kina, and no exchange rate has been agreed anywhere.
 */
export const receivablesAgingReport: ReportDefinition = {
  name: 'receivables-aging',
  label: 'Receivables aging',
  description:
    'What each customer owes on posted invoices, split by how long it has been due.',
  icon: 'Hourglass',
  permission: 'invoices:read',
  columns: [
    {
      object: 'customers',
      field: 'businessName',
      as: 'customerName',
      label: 'Customer',
    },
    { computed: 'TEXT', as: 'currency', label: 'Currency' },
    { computed: 'NUMBER', as: 'openInvoices', label: 'Open invoices' },
    ...BUCKETS.map(({ as, label }) => ({
      computed: 'CURRENCY' as const,
      as,
      label,
    })),
    { computed: 'CURRENCY', as: 'totalDue', label: 'Total due' },
  ],
  run: async (workspaceId, query) => {
    const conditions: (SQL | undefined)[] = [openReceivables(workspaceId)];

    if (query.search !== undefined && query.search !== '') {
      conditions.push(
        sql`${customer.businessName} ilike ${`%${query.search}%`}`,
      );
    }

    if (query.cursor !== undefined) {
      const cursor = decodeAgingCursor(query.cursor);

      conditions.push(
        sql`(${customer.businessName}, ${invoice.currencyCode}, ${customer.id}) > (${cursor.value.name}, ${cursor.value.currency}, ${cursor.id}::uuid)`,
      );
    }

    const rows = await db
      .select({
        id: customer.id,
        customerName: customer.businessName,
        currency: invoice.currencyCode,
        openInvoices: sql<number>`count(*)::int`,
        ...Object.fromEntries(
          BUCKETS.map(({ as, where }) => [
            as,
            moneySum(balance, invoice.currencyCode, where),
          ]),
        ),
        totalDue: moneySum(balance, invoice.currencyCode),
      })
      .from(invoice)
      .innerJoin(customer, eq(customer.id, invoice.customerId))
      .where(and(...conditions))
      .groupBy(customer.id, customer.businessName, invoice.currencyCode)
      .orderBy(customer.businessName, invoice.currencyCode, customer.id)
      .limit(query.limit + 1);

    return keysetPage(rows, query.limit, (last) =>
      encodeCursor({
        value: { name: last.customerName, currency: last.currency },
        id: last.id,
      }),
    );
  },
};
