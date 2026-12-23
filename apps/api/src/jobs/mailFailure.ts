import type { Job } from 'bullmq';

import { db } from '#/db/client';
import { notify, notifyHolders } from '#/modules/notification/notify';
import type { MailJob } from './queues';

/**
 * Tells whoever queued a mail that it was not sent — once, after its last
 * attempt. BullMQ reports every failed attempt, and one that will be retried
 * is not news yet.
 */
export const reportMailFailure = async (
  job: Pick<Job<MailJob>, 'data' | 'attemptsMade' | 'opts'>,
  error: Error,
): Promise<void> => {
  if (job.attemptsMade < (job.opts.attempts ?? 1)) return;

  const message = {
    kind: 'mailFailed' as const,
    title: `The e-mail to ${job.data.to} was not sent`,
    body: `${job.data.subject}. The mail server said: ${error.message}`,
    objectName: job.data.objectName,
    recordId: job.data.recordId,
  };

  if (job.data.paymentReminder !== undefined) {
    await notifyHolders(db, job.data.workspaceId, 'sales.post', message);

    return;
  }

  await notify(db, job.data.workspaceId, [job.data.requestedBy], message);
};
