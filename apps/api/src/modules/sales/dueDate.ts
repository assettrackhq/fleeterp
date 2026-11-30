import { and, eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import type { Queryable } from '#/metadata/recordNumbering';
import type { AnyRow } from '#/metadata/row';
import { DAY_MS } from './numbering';

/**
 * The day an invoice falls due: its date plus its customer's payment term.
 *
 * Stamped when the invoice is written rather than worked out when it is read,
 * because the term can change later and a sent invoice keeps the due date it
 * was sent with.
 */
export const dueDateFor = async (
  tx: Queryable,
  workspaceId: string,
  customerId: string,
  invoiceDate: Date,
): Promise<Date> => {
  const [buyer] = await tx
    .select({ paymentTerm: customer.paymentTerm })
    .from(customer)
    .where(
      and(eq(customer.workspaceId, workspaceId), eq(customer.id, customerId)),
    )
    .limit(1);

  return new Date(invoiceDate.getTime() + (buyer?.paymentTerm ?? 0) * DAY_MS);
};

const asDate = (value: unknown): Date | null =>
  value instanceof Date || typeof value === 'string' ? new Date(value) : null;

/**
 * The due date an invoice typed on the form gets, restamped when its date or
 * its customer changes — the same rule `raiseInvoice` applies to the invoices
 * a conversion or a billing run raises. It is read-only on the form, so
 * without this an invoice raised by hand never fell due.
 */
export const stampDueDate = async (
  workspaceId: string,
  values: AnyRow,
  current: AnyRow = {},
): Promise<AnyRow> => {
  if (values.invoiceDate === undefined && values.customerId === undefined) {
    return {};
  }

  const invoiceDate = asDate(values.invoiceDate ?? current.invoiceDate);
  const customerId = values.customerId ?? current.customerId;

  if (invoiceDate === null || typeof customerId !== 'string') {
    return { dueDate: null };
  }

  return {
    dueDate: await dueDateFor(db, workspaceId, customerId, invoiceDate),
  };
};
