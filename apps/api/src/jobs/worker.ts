import { Worker } from 'bullmq';

import { env } from '#/lib/env';
import { logger } from '#/lib/logger';
import { sendWithWorkspaceAccount } from '#/lib/mailer';
import { billWorkspace, sweepWorkspaces } from './billing';
import { renderMailAttachments } from './mailAttachments';
import { reportMailFailure } from './mailFailure';
import {
  type BillingJob,
  billingQueue,
  connection,
  type MailJob,
} from './queues';

/**
 * The `pnpm worker` entrypoint — a separate process from the API, so a slow
 * SMTP handshake or a long PDF render cannot delay a request
 * (stack/07-tooling-and-ci.md).
 *
 * Each queue gets its own worker with its own concurrency: mail is mostly
 * waiting on a remote server, so several at once is free; a render is CPU and
 * should not be.
 */
const mailWorker = new Worker<MailJob>(
  'mail',
  async (job) => {
    const result = await sendWithWorkspaceAccount(
      job.data.workspaceId,
      job.data.accountType,
      {
        to: job.data.to,
        cc: job.data.cc,
        subject: job.data.subject,
        text: job.data.body,
        attachments: await renderMailAttachments(job.data),
      },
    );

    logger.info(
      {
        jobId: job.id,
        objectName: job.data.objectName,
        recordId: job.data.recordId,
        messageId: result.messageId,
      },
      'mail sent',
    );

    return result;
  },
  { connection, concurrency: 5, prefix: env.BULLMQ_PREFIX },
);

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

const shutdown = async (): Promise<void> => {
  await mailWorker.close();
  await billingWorker.close();
  process.exit(0);
};

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());

void scheduleBilling().then(
  () => logger.info('worker started: mail, billing (daily at 02:00)'),
  (error: unknown) =>
    logger.error({ err: error }, 'could not schedule the billing run'),
);
