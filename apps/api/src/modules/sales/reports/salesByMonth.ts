import { and, eq, isNotNull, isNull, type SQL, sql } from 'drizzle-orm';

import { db } from '#/db/client';
import { invoice } from '#/db/schema/invoice';
import { decodeCursor, encodeCursor, keysetPage } from '#/metadata/cursor';
import type { ReportDefinition } from '#/modules/report/registry';
import { microsOf, moneySum } from './receivables';

// The month an invoice is booked to: the one it is dated in. One posted
// without a date is booked to the month it was posted.
const month = sql<string>`to_char(coalesce(${invoice.invoiceDate}, ${invoice.postedAt}) at time zone 'UTC', 'YYYY-MM')`;

const TOTALS = [
  { as: 'subtotal', label: 'Subtotal' },
  { as: 'taxTotal', label: 'Tax' },
  { as: 'total', label: 'Total' },
  { as: 'amountCredited', label: 'Credited' },
  { as: 'amountPaid', label: 'Paid' },
  { as: 'balanceDue', label: 'Outstanding' },
] as const;

/** A row is month × currency; the boundary is that same pair. */
const decodeMonthCursor = (
  cursor: string,
): { month: string; currency: string } => {
  const { value } = decodeCursor(cursor);
  const decoded = value as { month?: unknown; currency?: unknown };

  if (
    typeof decoded?.month !== 'string' ||
    typeof decoded?.currency !== 'string'
  ) {
    throw new Error('Malformed cursor');
  }

  return { month: decoded.month, currency: decoded.currency };
};

/**
 * **Decided, not observed.** What was invoiced each month, newest
 * first. Every posted invoice counts, including one later credited in full:
 * the sale happened in its month and the credit is its own column, which is
 * how the two reconcile against the ledger.
 *
 * Rows are per month and currency: an invoice keeps the currency it was
 * raised in, so a company that moved from kina to euros sees both months'
 * amounts in their own currency rather than one added total.
 */
export const salesByMonthReport: ReportDefinition = {
  name: 'sales-by-month',
  label: 'Sales by month',
  description:
    'Posted invoices per month: what was invoiced, credited, paid and is still owed.',
  icon: 'ChartColumn',
  permission: 'invoices:read',
  scope: { object: 'customers', label: 'Customer' },
  columns: [
    { computed: 'MONTH', as: 'month', label: 'Month' },
    { computed: 'TEXT', as: 'currency', label: 'Currency' },
    { computed: 'NUMBER', as: 'invoiceCount', label: 'Invoices' },
    ...TOTALS.map(({ as, label }) => ({
      computed: 'CURRENCY' as const,
      as,
      label,
    })),
  ],
  run: async (workspaceId, query) => {
    const conditions: (SQL | undefined)[] = [
      eq(invoice.workspaceId, workspaceId),
      isNull(invoice.deletedAt),
      isNotNull(invoice.postedAt),
    ];

    if (query.scopeId !== undefined) {
      conditions.push(eq(invoice.customerId, query.scopeId));
    }

    if (query.cursor !== undefined) {
      const cursor = decodeMonthCursor(query.cursor);

      conditions.push(
        sql`(${month}, ${invoice.currencyCode}) < (${cursor.month}, ${cursor.currency})`,
      );
    }

    const rows = await db
      .select({
        month,
        currency: invoice.currencyCode,
        invoiceCount: sql<number>`count(*)::int`,
        ...Object.fromEntries(
          TOTALS.map(({ as }) => [
            as,
            moneySum(microsOf(invoice[as]), invoice.currencyCode),
          ]),
        ),
      })
      .from(invoice)
      .where(and(...conditions))
      .groupBy(month, invoice.currencyCode)
      .orderBy(sql`${month} desc`, sql`${invoice.currencyCode} desc`)
      .limit(query.limit + 1);

    return keysetPage(rows, query.limit, (last) =>
      encodeCursor({
        value: { month: last.month, currency: last.currency },
        id: last.currency,
      }),
    );
  },
};
