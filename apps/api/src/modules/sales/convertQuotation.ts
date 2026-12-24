import { ORPCError } from '@orpc/server';
import { and, asc, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { invoice } from '#/db/schema/invoice';
import { quotation, quotationLine } from '#/db/schema/quotation';
import { recordActivityIn } from '#/metadata/activityService';
import { requirePermission } from '#/metadata/recordGuards';
import type { WriteContext } from '#/metadata/recordRules';
import { snapshotOf } from './billingSnapshot';
import {
  invoiceLineFrom,
  type RaisedInvoice,
  raiseInvoice,
} from './raiseInvoice';

export type ConversionResult = RaisedInvoice;

/**
 * **Decided, not observed.** The legacy system answers
 * `POST /v1/action/quotation/convert-invoice/{id}` and 813 of its 1,283 quotes
 * are in the `invoiced` state that follows, but no write path was reachable, so
 * what it copies was never seen.
 *
 * What it does here is the standard reading, and each part of it is a decision
 * worth stating:
 *
 * - **Only an approved quote converts.** An open quote has not been agreed and
 *   a canceled one never will be.
 * - **It copies, it does not reprice.** The customer agreed to the numbers on
 *   the quotation; a conversion that re-read today's price list could change
 *   them silently. The lines, their prices and the totals carry over exactly.
 * - **It runs once.** The new invoice points back at the quote, and a second
 *   attempt is refused — both because the quote has left `approved` and because
 *   an invoice already names it.
 * - **The invoice is dated today**, not on the quote's date, and falls due
 *   after the customer's payment term. A quotation from March invoiced in
 *   September is not payable in April.
 */
export const convertQuotation = async (
  context: WriteContext,
  quotationId: string,
): Promise<ConversionResult> => {
  requirePermission(context, 'sales.convert', 'convert a quotation');

  const { workspaceId, userId } = context;

  const result = await db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(quotation)
      .where(
        and(
          eq(quotation.workspaceId, workspaceId),
          eq(quotation.id, quotationId),
          isNull(quotation.deletedAt),
        ),
      )
      .limit(1)
      .for('update');

    if (quote === undefined) {
      throw new ORPCError('NOT_FOUND', {
        message: `No quotation with id ${quotationId}`,
      });
    }

    if (quote.status !== 'approved') {
      throw new ORPCError('CONFLICT', {
        message:
          quote.status === 'invoiced'
            ? 'This quotation has already been invoiced.'
            : `A quotation is invoiced from approved, not from ${quote.status}.`,
      });
    }

    const [existing] = await tx
      .select({ recordNumber: invoice.recordNumber })
      .from(invoice)
      .where(
        and(
          eq(invoice.workspaceId, workspaceId),
          eq(invoice.quotationId, quotationId),
          isNull(invoice.deletedAt),
        ),
      )
      .limit(1);

    if (existing !== undefined) {
      throw new ORPCError('CONFLICT', {
        message: `This quotation was already invoiced as ${existing.recordNumber}.`,
      });
    }

    const lines = await tx
      .select()
      .from(quotationLine)
      .where(
        and(
          eq(quotationLine.workspaceId, workspaceId),
          eq(quotationLine.documentId, quotationId),
          isNull(quotationLine.deletedAt),
        ),
      )
      .orderBy(asc(quotationLine.position));

    if (lines.length === 0) {
      throw new ORPCError('BAD_REQUEST', {
        message: 'A quotation with no lines has nothing to invoice',
      });
    }

    // Copied, not repriced: the customer agreed to the numbers on the quote.
    const raised = await raiseInvoice(tx, context, {
      invoiceDate: new Date(),
      header: {
        customerId: quote.customerId,
        divisionId: quote.divisionId,
        quotationId,
        name: quote.description,
        description: quote.description,
        ...snapshotOf(quote),
        billingPeriodFrom: quote.billingPeriodFrom,
        billingPeriodTo: quote.billingPeriodTo,
        subtotal: quote.subtotal,
        taxTotal: quote.taxTotal,
        total: quote.total,
      },
      lines: lines.map(invoiceLineFrom),
    });

    await tx
      .update(quotation)
      .set({ status: 'invoiced', updatedBy: userId })
      .where(
        and(
          eq(quotation.workspaceId, workspaceId),
          eq(quotation.id, quotationId),
        ),
      );

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName: 'quotations',
        recordId: quotationId,
        action: 'updated',
        changes: { status: { from: 'approved', to: 'invoiced' } },
        actorId: userId,
      },
    ]);

    return raised;
  });

  return result;
};
