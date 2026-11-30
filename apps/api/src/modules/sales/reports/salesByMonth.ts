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
  { as: 'subtotal', label: 'Excl. GST' },
  { as: 'taxTotal', label: 'GST' },
  { as: 'total', label: 'Total' },
  { as: 'amountCredited', label: 'Credited' },
  { as: 'amountPaid', label: 'Paid' },
  { as: 'balanceDue', label: 'Outstanding' },
] as const;

/**
 * **Decided, not observed.** What was invoiced each month, newest
 * first. Every posted invoice counts, including one later credited in full:
 * the sale happened in its month and the credit is its own column, which is
 * how the two reconcile against the ledger.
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
      conditions.push(sql`${month} < ${decodeCursor(query.cursor).value}`);
    }

    const rows = await db
      .select({
        month,
        invoiceCount: sql<number>`count(*)::int`,
        ...Object.fromEntries(
          TOTALS.map(({ as }) => [as, moneySum(microsOf(invoice[as]))]),
        ),
      })
      .from(invoice)
      .where(and(...conditions))
      .groupBy(month)
      // A month is one group, so the month alone is a total order.
      .orderBy(sql`${month} desc`)
      .limit(query.limit + 1);

    return keysetPage(rows, query.limit, (last) =>
      encodeCursor({ value: last.month, id: last.month }),
    );
  },
};
