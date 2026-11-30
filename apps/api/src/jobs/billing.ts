import { db } from '#/db/client';
import { organization } from '#/db/schema/auth';
import { logger } from '#/lib/logger';
import type { WriteContext } from '#/metadata/recordRules';
import {
  type NotificationMessage,
  notifyHolders,
} from '#/modules/notification/notify';
import {
  type BillingRunResult,
  runDueSubscriptions,
} from '#/modules/sales/billingRun';
import { BILLING_ACTOR_ID, billingQueue } from './queues';

/**
 * The nightly billing run.
 *
 * It is split in two on purpose: the sweep finds the workspaces and queues one
 * job each, and each job bills one workspace. A tenant with a broken
 * subscription therefore fails its own job and retries on its own schedule,
 * instead of a single long job dying halfway through and leaving half the
 * platform billed.
 *
 * The run writes as `BILLING_ACTOR_ID` rather than as whoever last logged in —
 * an invoice raised at two in the morning was not raised by a person, and the
 * history should not claim it was.
 */
const systemContext = (workspaceId: string): WriteContext => ({
  workspaceId,
  userId: BILLING_ACTOR_ID,
  permissions: new Set(['sales.run']),
});

const plural = (count: number, noun: string): string =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

const runSummary = ({
  billed,
  failed,
}: BillingRunResult): NotificationMessage => ({
  kind: 'invoicesRaised',
  title:
    billed > 0
      ? `The subscription run raised ${plural(billed, 'invoice')}`
      : 'The subscription run billed nothing',
  body: [
    billed > 0 ? 'They are unposted: check them and post them.' : null,
    failed > 0
      ? `${plural(failed, 'subscription')} could not be billed and will be tried again on the next run.`
      : null,
  ]
    .filter(Boolean)
    .join(' '),
  objectName: 'invoices',
});

export const billWorkspace = async (
  workspaceId: string,
  at: Date = new Date(),
): Promise<BillingRunResult> => {
  const result = await runDueSubscriptions(systemContext(workspaceId), at);

  if (result.billed > 0 || result.failed > 0) {
    logger.info(
      { workspaceId, billed: result.billed, failed: result.failed },
      'billing run complete',
    );
    // Nobody pressed a button, so nobody is looking at the result: whoever
    // posts invoices is told there are drafts waiting, and what did not bill.
    await notifyHolders(db, workspaceId, 'sales.post', runSummary(result));
  }

  return result;
};

/** Queues one billing job per workspace. Called by the scheduled sweep. */
export const sweepWorkspaces = async (): Promise<number> => {
  const workspaces = await db
    .select({ id: organization.id })
    .from(organization);

  await billingQueue.addBulk(
    workspaces.map((workspace) => ({
      name: 'bill-workspace',
      data: { workspaceId: workspace.id },
    })),
  );

  return workspaces.length;
};
