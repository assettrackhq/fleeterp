import { and, asc, eq, isNull, lte } from 'drizzle-orm';

import { db } from '#/db/client';
import { subscription } from '#/db/schema/subscription';
import { logger } from '#/lib/logger';
import { requirePermission } from '#/metadata/recordGuards';
import type { WriteContext } from '#/metadata/recordRules';
import { runSubscription } from './subscriptionRun';

export type BillingRunResult = {
  billed: number;
  failed: number;
  invoices: string[];
};

/**
 * Every subscription that is due, billed once.
 *
 * Once per call, not until caught up: a subscription three months behind
 * catches up over three runs rather than raising three invoices in one night,
 * which keeps a mistake in `nextRunAt` to one invoice a day instead of a year's
 * worth at once.
 *
 * One failure does not stop the rest — each subscription is its own
 * transaction, so a bad line on one customer's plan cannot hold up everyone
 * else's billing.
 */
export const runDueSubscriptions = async (
  context: WriteContext,
  at: Date = new Date(),
): Promise<BillingRunResult> => {
  requirePermission(context, 'sales.run', 'run subscriptions');

  const due = await db
    .select({ id: subscription.id })
    .from(subscription)
    .where(
      and(
        eq(subscription.workspaceId, context.workspaceId),
        eq(subscription.status, 'active'),
        lte(subscription.nextRunAt, at),
        isNull(subscription.deletedAt),
      ),
    )
    .orderBy(asc(subscription.nextRunAt));

  const invoices: string[] = [];
  let failed = 0;

  for (const plan of due) {
    try {
      const result = await runSubscription(context, plan.id, at);

      invoices.push(result.recordNumber);
    } catch (error) {
      failed += 1;
      logger.error(
        {
          subscriptionId: plan.id,
          workspaceId: context.workspaceId,
          err: error,
        },
        'subscription run failed',
      );
    }
  }

  return { billed: invoices.length, failed, invoices };
};
