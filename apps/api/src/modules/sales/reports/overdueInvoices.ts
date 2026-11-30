import { and, eq, or, type SQL, sql } from 'drizzle-orm';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import { invoice } from '#/db/schema/invoice';
import {
  afterCursor,
  cursorOrder,
  decodeCursor,
  encodeCursor,
  keysetPage,
} from '#/metadata/cursor';
import type { ReportDefinition } from '#/modules/report/registry';
import { daysOverdue, openReceivables } from './receivables';

/**
 * **Decided, not observed.** The collections list: every posted
 * invoice past its due date with money still owing, oldest first — the order
 * someone works down the phone in. Scoped to one customer it is that
 * customer's statement of what is overdue.
 */
export const overdueInvoicesReport: ReportDefinition = {
  name: 'overdue-invoices',
  label: 'Overdue invoices',
  description:
    'Posted invoices past their due date with a balance left, oldest first.',
  icon: 'AlarmClock',
  permission: 'invoices:read',
  scope: { object: 'customers', label: 'Customer' },
  columns: [
    { object: 'invoices', field: 'recordNumber' },
    {
      object: 'customers',
      field: 'businessName',
      as: 'customerName',
      label: 'Customer',
    },
    { object: 'invoices', field: 'invoiceDate' },
    { object: 'invoices', field: 'dueDate' },
    { computed: 'NUMBER', as: 'daysOverdue', label: 'Days overdue' },
    { object: 'invoices', field: 'total' },
    { object: 'invoices', field: 'amountPaid' },
    { object: 'invoices', field: 'amountCredited' },
    { object: 'invoices', field: 'balanceDue' },
  ],
  run: async (workspaceId, query) => {
    const conditions: (SQL | undefined)[] = [
      openReceivables(workspaceId),
      sql`${daysOverdue} > 0`,
    ];

    if (query.scopeId !== undefined) {
      conditions.push(eq(invoice.customerId, query.scopeId));
    }

    if (query.search !== undefined && query.search !== '') {
      const pattern = `%${query.search}%`;

      conditions.push(
        or(
          sql`${invoice.recordNumber} ilike ${pattern}`,
          sql`${customer.businessName} ilike ${pattern}`,
        ),
      );
    }

    if (query.cursor !== undefined) {
      conditions.push(
        afterCursor(invoice.dueDate, invoice.id, decodeCursor(query.cursor)),
      );
    }

    const rows = await db
      .select({
        id: invoice.id,
        recordNumber: invoice.recordNumber,
        customerName: customer.businessName,
        invoiceDate: invoice.invoiceDate,
        dueDate: invoice.dueDate,
        daysOverdue,
        total: invoice.total,
        amountPaid: invoice.amountPaid,
        amountCredited: invoice.amountCredited,
        balanceDue: invoice.balanceDue,
      })
      .from(invoice)
      .innerJoin(customer, eq(customer.id, invoice.customerId))
      .where(and(...conditions))
      .orderBy(...cursorOrder(invoice.dueDate, invoice.id))
      .limit(query.limit + 1);

    return keysetPage(rows, query.limit, (last) =>
      encodeCursor({ value: last.dueDate, id: last.id }),
    );
  },
};
