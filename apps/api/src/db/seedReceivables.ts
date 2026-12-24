import { and, asc, eq, inArray } from 'drizzle-orm';

import { db } from '#/db/client';
import { creditNote, creditNoteLine } from '#/db/schema/creditNote';
import { invoice, invoiceLine } from '#/db/schema/invoice';
import { payment } from '#/db/schema/payment';
import { settleInvoices } from '#/modules/sales/invoiceBalance';
import { asMoney, money } from '#/modules/sales/money';
import { DAY_MS } from '#/modules/sales/numbering';
import { invoiceLineFrom } from '#/modules/sales/raiseInvoice';
import { retotal } from '#/modules/sales/totals';
import { createRandom, pad, pick } from './seedHelpers';

const METHODS = ['bank_transfer', 'bank_transfer', 'cash', 'cheque'] as const;
const CREDIT_NOTES = 4;

/**
 * What has been paid and taken back on the demo invoices: the payment behind
 * every paid invoice, a part payment on about a third of the posted ones, and
 * a few posted credit notes for one line each.
 *
 * Balances and statuses are then worked out by `settleInvoices`, the function
 * the application settles with, so a demo balance is what the same payments
 * would leave had someone recorded them.
 */
export const seedReceivables = async (workspaceId: string): Promise<void> => {
  const random = createRandom(131);
  // A payment or a credit that follows a recent invoice lands today at the
  // latest; a demo ledger with tomorrow's receipts in it reads as a bug.
  const now = Date.now();
  const notAfterToday = (date: Date) => new Date(Math.min(date.getTime(), now));

  await db.transaction(async (tx) => {
    const invoices = await tx
      .select()
      .from(invoice)
      .where(
        and(
          eq(invoice.workspaceId, workspaceId),
          inArray(invoice.status, ['posted', 'paid']),
        ),
      )
      .orderBy(asc(invoice.recordNumber));

    const payments = invoices.flatMap((row) => {
      const total = asMoney(row.total);
      const paidOn = row.paidAt ?? row.invoiceDate ?? new Date();
      const isPart = row.status === 'posted' && random() < 0.35;

      if (total === null || (row.status !== 'paid' && !isPart)) return [];

      return [
        {
          workspaceId,
          invoiceId: row.id,
          customerId: row.customerId,
          paymentDate: isPart
            ? notAfterToday(new Date(paidOn.getTime() + 14 * DAY_MS))
            : paidOn,
          // Half, to the toea: a part payment is a round sum in practice.
          amount: isPart
            ? money(
                Math.round(total.amountMicros / 20_000) * 10_000,
                total.currencyCode,
              )
            : total,
          method: pick(METHODS, random),
          reference: `BSP ${pad(Math.floor(random() * 999_999), 6)}`,
        },
      ];
    });

    if (payments.length > 0) {
      await tx.insert(payment).values(
        payments.map((row, index) => ({
          ...row,
          recordNumber: `TP-PAY${pad(index + 1, 6)}`,
        })),
      );
    }

    const paidIds = new Set(payments.map((row) => row.invoiceId));
    const credited = invoices
      .filter((row) => row.status === 'posted' && !paidIds.has(row.id))
      .slice(0, CREDIT_NOTES);

    for (const [index, row] of credited.entries()) {
      const [firstLine] = await tx
        .select()
        .from(invoiceLine)
        .where(eq(invoiceLine.documentId, row.id))
        .orderBy(asc(invoiceLine.position))
        .limit(1);

      if (firstLine === undefined) continue;

      const creditedOn = notAfterToday(
        new Date((row.invoiceDate ?? new Date()).getTime() + 10 * DAY_MS),
      );
      const [note] = await tx
        .insert(creditNote)
        .values({
          workspaceId,
          recordNumber: `TP-CN${pad(index + 1, 6)}`,
          status: 'posted',
          creditDate: creditedOn,
          customerId: row.customerId,
          divisionId: row.divisionId,
          invoiceId: row.id,
          reason: 'UNIT RETURNED — CREDIT FOR ONE LINE',
          postedAt: creditedOn,
          // A credit note keeps the terms of the invoice it credits.
          currencyCode: row.currencyCode,
          taxName: row.taxName,
          taxRateBps: row.taxRateBps,
          isTaxInclusive: row.isTaxInclusive,
        })
        .returning({ id: creditNote.id });

      if (note === undefined) continue;

      await tx.insert(creditNoteLine).values({
        ...invoiceLineFrom(firstLine),
        workspaceId,
        recordNumber: `TP-CNL${pad(index + 1, 6)}`,
        documentId: note.id,
      });
      await retotal(tx, workspaceId, 'credit-notes', note.id);
    }

    await settleInvoices(
      tx,
      workspaceId,
      invoices.map((row) => row.id),
    );

    console.log(
      `Seeded ${payments.length} payments and ${credited.length} credit notes`,
    );
  });
};
