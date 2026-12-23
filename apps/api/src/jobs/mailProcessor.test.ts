import type { Job } from 'bullmq';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderMailAttachments } from '#/jobs/mailAttachments';
import { processMailJob } from '#/jobs/mailProcessor';
import type { MailJob } from '#/jobs/queues';
import { sendWithWorkspaceAccount } from '#/lib/mailer';
import { paymentReminderRecipient } from '#/modules/sales/paymentReminder';

const send = vi.mocked(sendWithWorkspaceAccount);
const recipient = vi.mocked(paymentReminderRecipient);
const attachments = vi.mocked(renderMailAttachments);

vi.mock('#/lib/mailer', () => ({
  sendWithWorkspaceAccount: vi.fn(),
}));
vi.mock('#/modules/sales/paymentReminder', () => ({
  paymentReminderRecipient: vi.fn(),
}));
vi.mock('#/jobs/mailAttachments', () => ({
  renderMailAttachments: vi.fn(),
}));
vi.mock('#/lib/logger', () => ({
  logger: { info: vi.fn(), error: vi.fn() },
}));

const jobFor = (data: MailJob): Job<MailJob> =>
  ({ id: 'mail-1', data }) as Job<MailJob>;

const reminderData = {
  workspaceId: 'workspace-1',
  accountType: 'billing',
  to: 'queued@example.com',
  cc: [],
  subject: 'Payment reminder',
  body: 'Please pay',
  objectName: 'invoices',
  recordId: 'invoice-1',
  attachment: { kind: 'document' },
  paymentReminder: { dayOffset: 3 },
  requestedBy: 'test-user',
} satisfies MailJob;

describe('processMailJob', () => {
  beforeEach(() => {
    send.mockReset().mockResolvedValue({ messageId: '<sent@example.com>' });
    recipient.mockReset().mockResolvedValue('current@example.com');
    attachments.mockReset().mockResolvedValue([]);
  });

  it('leaves documents and scheduled reports on their original path', async () => {
    await processMailJob(
      jobFor({
        ...reminderData,
        attachment: undefined,
        paymentReminder: undefined,
      }),
    );

    expect(recipient).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(
      'workspace-1',
      'billing',
      expect.objectContaining({ to: 'queued@example.com' }),
    );
  });

  it('uses the freshly checked recipient and document attachment', async () => {
    await processMailJob(jobFor(reminderData));

    expect(recipient).toHaveBeenCalledWith('workspace-1', 'invoice-1', 3);
    expect(attachments).toHaveBeenCalledWith(reminderData);
    expect(send).toHaveBeenCalledWith(
      'workspace-1',
      'billing',
      expect.objectContaining({ to: 'current@example.com', attachments: [] }),
    );
  });

  it('does not render or send a reminder that is no longer due', async () => {
    recipient.mockResolvedValue(null);

    await expect(processMailJob(jobFor(reminderData))).resolves.toEqual({
      skipped: true,
    });
    expect(attachments).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('lets SMTP failures fail the BullMQ job', async () => {
    send.mockRejectedValue(new Error('SMTP offline'));
    await expect(processMailJob(jobFor(reminderData))).rejects.toThrow(
      'SMTP offline',
    );
  });
});
