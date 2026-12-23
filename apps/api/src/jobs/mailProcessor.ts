import type { Job } from 'bullmq';

import { logger } from '#/lib/logger';
import { sendWithWorkspaceAccount } from '#/lib/mailer';
import { paymentReminderRecipient } from '#/modules/sales/paymentReminder';
import { renderMailAttachments } from './mailAttachments';
import type { MailJob } from './queues';

export const processMailJob = async (job: Job<MailJob>) => {
  const to =
    job.data.paymentReminder === undefined
      ? job.data.to
      : await paymentReminderRecipient(
          job.data.workspaceId,
          job.data.recordId,
          job.data.paymentReminder.dayOffset,
        );

  if (to === null) {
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
      to,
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
};
