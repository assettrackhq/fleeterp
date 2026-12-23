import type { Job } from 'bullmq';

import { logger } from '#/lib/logger';
import { sendWithWorkspaceAccount } from '#/lib/mailer';
import { paymentReminderDelivery } from '#/modules/sales/paymentReminder';
import { renderMailAttachments } from './mailAttachments';
import type { MailJob } from './queues';

export const processMailJob = async (job: Job<MailJob>) => {
  const delivery =
    job.data.paymentReminder === undefined
      ? { to: job.data.to, subject: job.data.subject, body: job.data.body }
      : await paymentReminderDelivery(
          job.data.workspaceId,
          job.data.recordId,
          job.data.paymentReminder.dayOffset,
        );

  if (delivery === null) {
    logger.info(
      { jobId: job.id, recordId: job.data.recordId },
      'payment reminder no longer due',
    );

    return { skipped: true };
  }

  // Check before rendering too: a settled invoice must not spend time or send
  // a document that was current only when it entered the queue.
  const result = await sendWithWorkspaceAccount(
    job.data.workspaceId,
    job.data.accountType,
    {
      to: delivery.to,
      cc: job.data.cc,
      subject: delivery.subject,
      text: delivery.body,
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
};
