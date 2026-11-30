import type { Job } from 'bullmq';

import { db } from '#/db/client';
import { notify } from '#/modules/notification/notify';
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

  await notify(db, job.data.workspaceId, [job.data.requestedBy], {
    kind: 'mailFailed',
    title: `The e-mail to ${job.data.to} was not sent`,
    body: `${job.data.subject}. The mail server said: ${error.message}`,
    objectName: job.data.objectName,
    recordId: job.data.recordId,
  });
};
