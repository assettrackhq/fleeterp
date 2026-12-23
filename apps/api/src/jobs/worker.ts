import { Worker } from 'bullmq';

import { env } from '#/lib/env';
import { logger } from '#/lib/logger';
import { billWorkspace, sweepWorkspaces } from './billing';
import { reportMailFailure } from './mailFailure';
import { processMailJob } from './mailProcessor';
import {
  type BillingJob,
  billingQueue,
  connection,
  type MailJob,
  type PaymentReminderJob,
  paymentReminderQueue,
} from './queues';
import {
  queueWorkspacePaymentReminders,
  sweepPaymentReminderWorkspaces,
} from './reminders';

/**
 * The `pnpm worker` entrypoint — a separate process from the API, so a slow
 * SMTP handshake or a long PDF render cannot delay a request
 * (stack/07-tooling-and-ci.md).
 *
 * Each queue gets its own worker with its own concurrency: mail is mostly
 * waiting on a remote server, so several at once is free; a render is CPU and
 * should not be.
 */
const mailWorker = new Worker<MailJob>('mail', processMailJob, {
  connection,
  concurrency: 5,
  prefix: env.BULLMQ_PREFIX,
});

mailWorker.on('failed', (job, error) => {
  logger.error(
    { jobId: job?.id, recordId: job?.data.recordId, err: error },
    'mail job failed',
  );

  if (job === undefined) return;

  reportMailFailure(job, error).catch((notifyError: unknown) =>
    logger.error(
      { jobId: job.id, err: notifyError },
      'could not tell anyone the mail failed',
    ),
  );
});

/**
 * Billing. `bill-workspace` bills one tenant; `sweep` finds the tenants and
 * queues one of those each.
 *
 * Concurrency 1: two jobs billing the same workspace at once would both read
 * the same `nextRunAt` and raise the same invoice twice.
 */
const billingWorker = new Worker<BillingJob | Record<string, never>>(
  'billing',
  async (job) => {
    if (job.name === 'sweep') {
      const queued = await sweepWorkspaces();

      logger.info({ workspaces: queued }, 'billing sweep queued');

      return { queued };
    }

    const { workspaceId } = job.data as BillingJob;

    return billWorkspace(workspaceId);
  },
  { connection, concurrency: 1, prefix: env.BULLMQ_PREFIX },
);

billingWorker.on('failed', (job, error) => {
  logger.error(
    { jobId: job?.id, name: job?.name, err: error },
    'billing failed',
  );
});

const paymentReminderWorker = new Worker<
  PaymentReminderJob | Record<string, never>
>(
  'payment-reminders',
  async (job) => {
    if (job.name === 'sweep') {
      const queued = await sweepPaymentReminderWorkspaces();

      logger.info({ workspaces: queued }, 'payment reminder sweep queued');

      return { queued };
    }

    const { workspaceId } = job.data as PaymentReminderJob;
    const queued = await queueWorkspacePaymentReminders(workspaceId);

    return { queued };
  },
  { connection, concurrency: 1, prefix: env.BULLMQ_PREFIX },
);

paymentReminderWorker.on('failed', (job, error) => {
  logger.error(
    { jobId: job?.id, name: job?.name, err: error },
    'payment reminders failed',
  );
});

/**
 * 02:00 daily, in the server's timezone — after the day it bills for has ended
 * and before anyone is looking at the invoice list. Upserted on every start, so
 * changing the schedule is changing this line.
 */
const scheduleBilling = async (): Promise<void> => {
  await billingQueue.upsertJobScheduler(
    'daily-billing',
    { pattern: '0 2 * * *' },
    { name: 'sweep' },
  );
};

const schedulePaymentReminders = async (): Promise<void> => {
  await paymentReminderQueue.upsertJobScheduler(
    'daily-payment-reminders',
    { pattern: '0 3 * * *' },
    { name: 'sweep' },
  );
};

const shutdown = async (): Promise<void> => {
  await mailWorker.close();
  await billingWorker.close();
  await paymentReminderWorker.close();
  process.exit(0);
};

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());

void Promise.all([scheduleBilling(), schedulePaymentReminders()]).then(
  () =>
    logger.info(
      'worker started: mail, billing (daily at 02:00), payment reminders (daily at 03:00)',
    ),
  (error: unknown) =>
    logger.error({ err: error }, 'could not schedule the daily runs'),
);
