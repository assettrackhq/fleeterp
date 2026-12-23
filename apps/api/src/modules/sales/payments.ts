import { ORPCError } from '@orpc/server';
import { and, eq, isNull } from 'drizzle-orm';

import { invoice } from '#/db/schema/invoice';
import { requirePermission } from '#/metadata/recordGuards';
import type { Queryable } from '#/metadata/recordNumbering';
import type { RecordRules, WriteContext } from '#/metadata/recordRules';
import { settleInvoices } from './invoiceBalance';
import { asMoney, type Money, money } from './money';

const invoiceOf = async (
  tx: Queryable,
  workspaceId: string,
  invoiceId: string,
) => {
  const [row] = await tx
    .select({
      status: invoice.status,
      customerId: invoice.customerId,
      balanceDue: invoice.balanceDue,
      currencyCode: invoice.currencyCode,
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
      message: 'The invoice this payment is for does not exist',
      data: { field: 'invoiceId' },
    });
  }

  return {
    ...row,
    balanceDue: asMoney(row.balanceDue) ?? money(0, row.currencyCode),
  };
};

const refuse = (field: string, message: string): never => {
  throw new ORPCError('BAD_REQUEST', { message, data: { field } });
};

/** An amount above zero, in the invoice's currency, and no more than is owed. */
const checkedAmount = (value: unknown, owed: Money): Money => {
  const amount = asMoney(value);

  if (amount === null || amount.amountMicros <= 0) {
    return refuse('amount', 'A payment is an amount above zero');
  }

  if (amount.currencyCode !== owed.currencyCode) {
    return refuse('amount', `The invoice is in ${owed.currencyCode}`);
  }

  if (amount.amountMicros > owed.amountMicros) {
    return refuse('amount', 'A payment cannot be more than the balance due');
  }

  return amount;
};

const takesPayments = (context: WriteContext) =>
  requirePermission(context, 'sales.pay', 'record a payment');

/**
 * A payment is taken against a posted invoice and is never more than it still
 * owes: an overpayment is a credit the customer holds, and there is nowhere to
 * hold it until there is a ledger. Left empty, the amount is the balance and
 * the date is today — "Mark paid" is exactly that write.
 *
 * Every write settles the invoice again, deleting one included, so a payment
 * removed by mistake reopens what it had closed.
 */
export const paymentRules: RecordRules = {
  beforeCreate: async ({ tx, values, context }) => {
    takesPayments(context);

    const target = await invoiceOf(
      tx,
      context.workspaceId,
      String(values.invoiceId),
    );

    if (target.status !== 'posted') {
      throw new ORPCError('CONFLICT', {
        message: `This invoice is ${target.status}; only a posted invoice takes a payment.`,
      });
    }

    if (target.balanceDue.amountMicros <= 0) {
      refuse('invoiceId', 'This invoice owes nothing');
    }

    return {
      customerId: target.customerId,
      paymentDate: values.paymentDate ?? new Date(),
      amount:
        values.amount == null
          ? target.balanceDue
          : checkedAmount(values.amount, target.balanceDue),
    };
  },

  beforeUpdate: async ({ tx, values, current, context }) => {
    takesPayments(context);

    if (
      values.invoiceId !== undefined &&
      values.invoiceId !== current.invoiceId
    ) {
      refuse(
        'invoiceId',
        'A payment stays on the invoice it was taken against — delete it and record a new one',
      );
    }

    if (values.paymentDate === null)
      refuse('paymentDate', 'A payment needs its date');
    if (values.amount === undefined) return {};
    if (values.amount === null) refuse('amount', 'A payment needs an amount');

    const target = await invoiceOf(
      tx,
      context.workspaceId,
      String(current.invoiceId),
    );
    const previous =
      asMoney(current.amount) ?? money(0, target.balanceDue.currencyCode);

    checkedAmount(
      values.amount,
      money(
        target.balanceDue.amountMicros + previous.amountMicros,
        target.balanceDue.currencyCode,
      ),
    );

    return {};
  },

  afterWrite: ({ tx, rows, context }) =>
    settleInvoices(
      tx,
      context.workspaceId,
      rows.map((row) => row.invoiceId),
    ),
};
