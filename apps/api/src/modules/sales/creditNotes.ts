import { ORPCError } from '@orpc/server';
import { and, asc, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { creditNote, creditNoteLine } from '#/db/schema/creditNote';
import { invoice, invoiceLine } from '#/db/schema/invoice';
import { requirePermission } from '#/metadata/recordGuards';
import type { Queryable } from '#/metadata/recordNumbering';
import type { RecordRules, WriteContext } from '#/metadata/recordRules';
import { snapshotOf } from './billingSnapshot';
import { requireOpen } from './lineRules';
import { asMoney, money } from './money';
import { numberLines, reserveOne } from './numbering';
import { invoiceLineFrom } from './raiseInvoice';
import { retotal } from './totals';

/**
 * The invoice a credit note takes back from: a posted one that still owes
 * something. A paid invoice would need its money refunded, and refunds are not
 * modelled until there is a ledger to pay them from.
 */
export const creditableInvoice = async (
  tx: Queryable,
  workspaceId: string,
  invoiceId: string,
) => {
  const [row] = await tx
    .select({
      recordNumber: invoice.recordNumber,
      status: invoice.status,
      customerId: invoice.customerId,
      divisionId: invoice.divisionId,
      balanceDue: invoice.balanceDue,
      currencyCode: invoice.currencyCode,
      taxName: invoice.taxName,
      taxRateBps: invoice.taxRateBps,
      isTaxInclusive: invoice.isTaxInclusive,
    })
    .from(invoice)
    .where(
      and(
        eq(invoice.workspaceId, workspaceId),
        eq(invoice.id, invoiceId),
        isNull(invoice.deletedAt),
      ),
    )
    .limit(1)
    .for('update');

  if (row === undefined) {
    throw new ORPCError('NOT_FOUND', {
      message: `No invoice with id ${invoiceId}`,
      data: { field: 'invoiceId' },
    });
  }

  if (row.status !== 'posted') {
    throw new ORPCError('CONFLICT', {
      message: `This invoice is ${row.status}; only a posted invoice with a balance can be credited.`,
    });
  }

  return {
    ...row,
    balanceDue: asMoney(row.balanceDue) ?? money(0, row.currencyCode),
  };
};

/**
 * A credit note is for whoever was invoiced, so the party is the invoice's
 * and the invoice cannot be swapped once lines have been taken from it.
 */
export const creditNoteRules: RecordRules = {
  beforeCreate: async ({ tx, values, context }) => {
    const target = await creditableInvoice(
      tx,
      context.workspaceId,
      String(values.invoiceId),
    );

    return {
      customerId: target.customerId,
      divisionId: target.divisionId,
      ...snapshotOf(target),
      creditDate: values.creditDate ?? new Date(),
    };
  },

  beforeUpdate: ({ values, current }) => {
    requireOpen('credit-notes', current.status);

    if (
      values.invoiceId !== undefined &&
      values.invoiceId !== current.invoiceId
    ) {
      throw new ORPCError('BAD_REQUEST', {
        message:
          'A credit note stays on the invoice it was raised against — delete it and raise a new one',
        data: { field: 'invoiceId' },
      });
    }

    return {};
  },

  beforeDelete: ({ current }) => requireOpen('credit-notes', current.status),
};

export type RaisedCreditNote = {
  creditNoteId: string;
  recordNumber: string;
  lines: number;
};

/**
 * Raises a draft credit note for a posted invoice with every line copied, at
 * the invoice's prices: what is taken back is valued at what was charged. The
 * draft is then trimmed to what is actually credited before it is posted.
 */
export const raiseCreditNote = async (
  context: WriteContext,
  invoiceId: string,
): Promise<RaisedCreditNote> => {
  requirePermission(context, 'sales.post', 'raise a credit note');

  const { workspaceId, userId } = context;

  return db.transaction(async (tx) => {
    const target = await creditableInvoice(tx, workspaceId, invoiceId);
    const lines = await tx
      .select()
      .from(invoiceLine)
      .where(
        and(
          eq(invoiceLine.workspaceId, workspaceId),
          eq(invoiceLine.documentId, invoiceId),
          isNull(invoiceLine.deletedAt),
        ),
      )
      .orderBy(asc(invoiceLine.position));

    const recordNumber = await reserveOne(tx, workspaceId, 'credit-notes');
    const [created] = await tx
      .insert(creditNote)
      .values({
        workspaceId,
        recordNumber,
        customerId: target.customerId,
        divisionId: target.divisionId,
        ...snapshotOf(target),
        invoiceId,
        creditDate: new Date(),
        reason: `Credit against ${target.recordNumber}`,
        createdBy: userId,
        updatedBy: userId,
      })
      .returning({ id: creditNote.id });

    if (created === undefined) {
      throw new ORPCError('INTERNAL_SERVER_ERROR', {
        message: 'Insert returned no row',
      });
    }

    if (lines.length > 0) {
      const numbers = await numberLines(
        tx,
        workspaceId,
        'credit-note-lines',
        lines.length,
      );

      await tx.insert(creditNoteLine).values(
        lines.map((line, index) => ({
          ...invoiceLineFrom(line),
          workspaceId,
          recordNumber: numbers[index] ?? `${recordNumber}-${index + 1}`,
          documentId: created.id,
          createdBy: userId,
          updatedBy: userId,
        })),
      );
    }

    await retotal(tx, workspaceId, 'credit-notes', created.id);

    return { creditNoteId: created.id, recordNumber, lines: lines.length };
  });
};
