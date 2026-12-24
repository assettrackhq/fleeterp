import { and, eq, isNull } from 'drizzle-orm';

import { creditNote } from '#/db/schema/creditNote';
import { invoice } from '#/db/schema/invoice';
import { payment } from '#/db/schema/payment';
import type { Tx } from '#/metadata/recordNumbering';
import { asMoney, type Money, money, sum } from './money';

type InvoiceStatus = typeof invoice.$inferSelect.status;

export type Settlement = {
  from: InvoiceStatus;
  to: InvoiceStatus;
  balanceDue: Money;
};

const nonNull = <T>(value: T | null): value is T => value !== null;

/**
 * What a posted invoice's status is, given what has come off it.
 *
 * Owing anything, it is `posted`. Settled with money, it is `paid`. Settled
 * entirely by credit notes, nothing was ever paid — the invoice was taken back,
 * which is the one way a posted invoice is `canceled`.
 */
const statusOf = (
  balanceDue: Money,
  amountPaid: Money,
  amountCredited: Money,
): InvoiceStatus => {
  if (balanceDue.amountMicros > 0) return 'posted';
  if (amountPaid.amountMicros > 0) return 'paid';
  if (amountCredited.amountMicros > 0) return 'canceled';

  // A posted invoice for nothing owes nothing and was never paid.
  return 'posted';
};

/**
 * **Decided, not observed.** An invoice's balance and its paid
 * status are what its payments and posted credit notes add up to, recomputed
 * inside the transaction of every write that changes either — the same way a
 * document's totals are recomputed from its lines.
 *
 * A draft is left alone: it owes nothing until it is posted. `paidAt` is the
 * date of the payment that settled it, not the moment someone looked.
 */
export const settleInvoice = async (
  tx: Tx,
  workspaceId: string,
  invoiceId: string,
): Promise<Settlement | null> => {
  const [row] = await tx
    .select({
      total: invoice.total,
      status: invoice.status,
      postedAt: invoice.postedAt,
      currencyCode: invoice.currencyCode,
    })
    .from(invoice)
    .where(and(eq(invoice.workspaceId, workspaceId), eq(invoice.id, invoiceId)))
    .limit(1);

  if (row === undefined || row.postedAt === null) return null;

  const total = asMoney(row.total) ?? money(0, row.currencyCode);
  const payments = await tx
    .select({ amount: payment.amount, paymentDate: payment.paymentDate })
    .from(payment)
    .where(
      and(
        eq(payment.workspaceId, workspaceId),
        eq(payment.invoiceId, invoiceId),
        isNull(payment.deletedAt),
      ),
    );
  const credits = await tx
    .select({ total: creditNote.total })
    .from(creditNote)
    .where(
      and(
        eq(creditNote.workspaceId, workspaceId),
        eq(creditNote.invoiceId, invoiceId),
        eq(creditNote.status, 'posted'),
        isNull(creditNote.deletedAt),
      ),
    );

  const amountPaid = sum(
    payments.map((row) => asMoney(row.amount)).filter(nonNull),
    total.currencyCode,
  );
  const amountCredited = sum(
    credits.map((row) => asMoney(row.total)).filter(nonNull),
    total.currencyCode,
  );
  const balanceDue = money(
    total.amountMicros - amountPaid.amountMicros - amountCredited.amountMicros,
    total.currencyCode,
  );
  const status = statusOf(balanceDue, amountPaid, amountCredited);
  const settledOn = payments
    .map((row) => row.paymentDate)
    .reduce<Date | null>(
      (latest, date) => (latest === null || date > latest ? date : latest),
      null,
    );

  await tx
    .update(invoice)
    .set({
      amountPaid,
      amountCredited,
      balanceDue,
      status,
      paidAt: status === 'paid' ? settledOn : null,
    })
    .where(
      and(eq(invoice.workspaceId, workspaceId), eq(invoice.id, invoiceId)),
    );

  return { from: row.status, to: status, balanceDue };
};

/** The invoices a write touched, settled once each. */
export const settleInvoices = async (
  tx: Tx,
  workspaceId: string,
  invoiceIds: Iterable<unknown>,
): Promise<void> => {
  for (const invoiceId of new Set(invoiceIds)) {
    await settleInvoice(tx, workspaceId, String(invoiceId));
  }
};
