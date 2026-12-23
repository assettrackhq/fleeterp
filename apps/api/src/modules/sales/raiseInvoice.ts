import { ORPCError } from '@orpc/server';

import { invoice, invoiceLine } from '#/db/schema/invoice';
import type { Tx } from '#/metadata/recordNumbering';
import type { WriteContext } from '#/metadata/recordRules';
import { dueDateFor } from './dueDate';
import { numberLines, reserveOne } from './numbering';

type NewInvoice = typeof invoice.$inferInsert;
type NewInvoiceLine = typeof invoiceLine.$inferInsert;

/** What the caller decides: who is billed, for what, and where it came from. */
export type InvoiceHeader = Pick<
  NewInvoice,
  | 'customerId'
  | 'divisionId'
  | 'jobFormId'
  | 'quotationId'
  | 'subscriptionId'
  | 'name'
  | 'description'
  | 'billingPeriodFrom'
  | 'billingPeriodTo'
  | 'subtotal'
  | 'taxTotal'
  | 'total'
  | 'currencyCode'
  | 'taxName'
  | 'taxRateBps'
  | 'isTaxInclusive'
>;

export type InvoiceLineValues = Pick<
  NewInvoiceLine,
  | 'position'
  | 'productId'
  | 'description'
  | 'assetTypeId'
  | 'priceLevelId'
  | 'unitPrice'
  | 'uom'
  | 'quantity'
  | 'amount'
>;

export type RaisedInvoice = {
  invoiceId: string;
  recordNumber: string;
  lines: number;
};

/**
 * Raises an unposted invoice and its lines, inside the caller's transaction.
 *
 * Both actions that create invoices — converting a quotation and running a
 * subscription — end here, so the things every invoice must get right are
 * decided once: it is numbered under the same lock as every other write, it
 * starts `unposted`, and it falls due after the customer's payment term counted
 * from the invoice date. The term is read at raise time and stamped, because a
 * sent invoice keeps the due date it was sent with.
 *
 * What the caller decides is everything that differs: whether the lines are
 * copied as they stand (a conversion) or repriced first (a run).
 */
export const raiseInvoice = async (
  tx: Tx,
  { workspaceId, userId }: WriteContext,
  {
    invoiceDate,
    header,
    lines,
  }: {
    invoiceDate: Date;
    header: InvoiceHeader;
    lines: InvoiceLineValues[];
  },
): Promise<RaisedInvoice> => {
  const recordNumber = await reserveOne(tx, workspaceId, 'invoices');

  const [created] = await tx
    .insert(invoice)
    .values({
      ...header,
      workspaceId,
      recordNumber,
      status: 'unposted',
      invoiceDate,
      dueDate: await dueDateFor(
        tx,
        workspaceId,
        header.customerId,
        invoiceDate,
      ),
      createdBy: userId,
      updatedBy: userId,
    })
    .returning({ id: invoice.id });

  if (created === undefined) {
    throw new ORPCError('INTERNAL_SERVER_ERROR', {
      message: 'Insert returned no row',
    });
  }

  const lineNumbers = await numberLines(
    tx,
    workspaceId,
    'invoice-lines',
    lines.length,
  );

  await tx.insert(invoiceLine).values(
    lines.map((line, index) => ({
      ...line,
      workspaceId,
      recordNumber: lineNumbers[index] ?? `${recordNumber}-${index + 1}`,
      documentId: created.id,
      createdBy: userId,
      updatedBy: userId,
    })),
  );

  return { invoiceId: created.id, recordNumber, lines: lines.length };
};

/** The columns a document line carries over to an invoice line, and no others. */
export const invoiceLineFrom = (
  line: InvoiceLineValues,
): InvoiceLineValues => ({
  position: line.position,
  productId: line.productId,
  description: line.description,
  assetTypeId: line.assetTypeId,
  priceLevelId: line.priceLevelId,
  unitPrice: line.unitPrice,
  uom: line.uom,
  quantity: line.quantity,
  amount: line.amount,
});
