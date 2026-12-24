import { ORPCError } from '@orpc/server';
import { and, asc, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { product } from '#/db/schema/product';
import { subscription, subscriptionLine } from '#/db/schema/subscription';
import { recordActivityIn } from '#/metadata/activityService';
import { requirePermission } from '#/metadata/recordGuards';
import type { WriteContext } from '#/metadata/recordRules';
import { periodBilledOn } from './billingPeriod';
import { snapshotOf } from './billingSnapshot';
import { asMoney, type Money, multiply } from './money';
import {
  contractRates,
  levelPrices,
  type PriceBook,
  priceFor,
} from './pricing';
import {
  type InvoiceLineValues,
  invoiceLineFrom,
  raiseInvoice,
} from './raiseInvoice';
import { advance } from './schedule';
import { totalsOf } from './totals';

export type RunResult = {
  subscriptionId: string;
  invoiceId: string;
  recordNumber: string;
  lines: number;
  nextRunAt: Date;
};

type PlanLine = {
  line: typeof subscriptionLine.$inferSelect;
  taxable: boolean | null;
  productPrice: unknown;
};

/**
 * One subscription line as it will be billed today: the price re-read through
 * the contract and the customer's level, the product, quantity and description
 * the subscription's own. Falls back to the line's stored price only when the
 * product has none at all.
 */
const repriceLine = (
  { line, taxable, productPrice }: PlanLine,
  book: PriceBook,
): { line: InvoiceLineValues; taxable: boolean; amount: Money | null } => {
  const unitPrice =
    priceFor(
      { id: line.productId, price: productPrice },
      line.priceLevelId,
      book,
    ) ?? asMoney(line.unitPrice);
  const amount = unitPrice === null ? null : multiply(unitPrice, line.quantity);

  return {
    line: { ...invoiceLineFrom(line), unitPrice, amount },
    taxable: taxable === true,
    amount,
  };
};

/**
 * **Decided, not observed.** A run raises **one invoice per
 * subscription per period**, not one per customer: the subscriptions carry
 * their own lines, their own descriptions and their own intervals, and merging
 * two of them would produce an invoice that neither one can be reconciled
 * against.
 *
 * The invoice is raised unposted. Billing and approving are different acts, and
 * a run that posted its own invoices would be an unattended process moving
 * documents into the ledger.
 *
 * Prices are re-read at run time through the contract rates — that
 * is the whole point of a recurring charge being a subscription rather than a
 * copied invoice — while the quantity, the product and the description are the
 * subscription's own.
 */
export const runSubscription = async (
  context: WriteContext,
  subscriptionId: string,
  at: Date = new Date(),
): Promise<RunResult> => {
  requirePermission(context, 'sales.run', 'run a subscription');

  const { workspaceId, userId } = context;

  const result = await db.transaction(async (tx) => {
    const [plan] = await tx
      .select()
      .from(subscription)
      .where(
        and(
          eq(subscription.workspaceId, workspaceId),
          eq(subscription.id, subscriptionId),
          isNull(subscription.deletedAt),
        ),
      )
      .limit(1)
      .for('update');

    if (plan === undefined) {
      throw new ORPCError('NOT_FOUND', {
        message: `No subscription with id ${subscriptionId}`,
      });
    }

    if (plan.status !== 'active') {
      throw new ORPCError('CONFLICT', {
        message: 'A nonactive subscription does not bill.',
      });
    }

    const lines = await tx
      .select({
        line: subscriptionLine,
        taxable: product.taxable,
        productPrice: product.price,
      })
      .from(subscriptionLine)
      .innerJoin(product, eq(subscriptionLine.productId, product.id))
      .where(
        and(
          eq(subscriptionLine.workspaceId, workspaceId),
          eq(subscriptionLine.documentId, subscriptionId),
          isNull(subscriptionLine.deletedAt),
        ),
      )
      .orderBy(asc(subscriptionLine.position));

    if (lines.length === 0) {
      throw new ORPCError('BAD_REQUEST', {
        message: 'A subscription with no lines has nothing to bill',
      });
    }

    const book: PriceBook = {
      contract: await contractRates(tx, workspaceId, plan.customerId, at),
      levels: await levelPrices(
        tx,
        workspaceId,
        lines.map(({ line }) => line.productId),
      ),
    };
    const priced = lines.map((row) => repriceLine(row, book));
    const terms = snapshotOf(plan);

    const raised = await raiseInvoice(tx, context, {
      invoiceDate: at,
      header: {
        customerId: plan.customerId,
        divisionId: plan.divisionId,
        jobFormId: plan.jobFormId,
        subscriptionId,
        name: plan.name,
        description: plan.description,
        ...terms,
        ...periodBilledOn(plan.nextRunAt, plan.interval),
        ...totalsOf(priced, terms),
      },
      lines: priced.map(({ line }) => line),
    });

    const nextRunAt = advance(plan.nextRunAt, plan.interval, plan.billingDay);

    await tx
      .update(subscription)
      .set({
        lastRunAt: at,
        nextRunAt,
        ...periodBilledOn(nextRunAt, plan.interval),
        updatedBy: userId,
      })
      .where(
        and(
          eq(subscription.workspaceId, workspaceId),
          eq(subscription.id, subscriptionId),
        ),
      );

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName: 'subscriptions',
        recordId: subscriptionId,
        action: 'updated',
        changes: {
          nextRunAt: {
            from: plan.nextRunAt.toISOString(),
            to: nextRunAt.toISOString(),
          },
        },
        actorId: userId,
      },
    ]);

    return { ...raised, nextRunAt };
  });

  return {
    subscriptionId,
    invoiceId: result.invoiceId,
    recordNumber: result.recordNumber,
    lines: result.lines,
    nextRunAt: result.nextRunAt,
  };
};
