import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { db } from '#/db/client';
import { workspaceEmailAccount } from '#/db/schema/workspaceProfile';
import { sendWithWorkspaceAccount } from '#/lib/mailer';
import { upsertEmailAccount } from '#/modules/workspace/profileService';

const sendMail = vi
  .fn()
  .mockResolvedValue({ messageId: '<probe@acme-tracking>' });
const createTransport = vi.fn().mockReturnValue({ sendMail });

vi.mock('nodemailer', () => ({
  createTransport: (options: unknown) => createTransport(options),
}));

/**
 * The mailer is the one place a stored credential is read back, so what it does
 * with it is worth asserting: the password reaches the transport decrypted and
 * nothing else does.
 */
describe('workspace mailer', () => {
  const workspaceId = randomUUID();
  const userId = randomUUID();

  beforeAll(async () => {
    await upsertEmailAccount(workspaceId, userId, {
      type: 'simActivationRequest',
      email: 'sims@acme-tracking.example',
      replyTo: 'ops@acme-tracking.example',
      username: 'sims',
      host: 'smtp.acme-tracking.example',
      port: 587,
      encryption: 'tls',
      password: 'a-real-password',
    });
  });

  afterAll(async () => {
    await db
      .delete(workspaceEmailAccount)
      .where(eq(workspaceEmailAccount.workspaceId, workspaceId));
  });

  it('opens the transport with the decrypted password', async () => {
    const result = await sendWithWorkspaceAccount(
      workspaceId,
      'simActivationRequest',
      { to: 'carrier@example.com', subject: 'Request', text: 'Body' },
    );

    expect(result.messageId).toBe('<probe@acme-tracking>');
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.acme-tracking.example',
        port: 587,
        secure: false,
        requireTLS: true,
        auth: { user: 'sims', pass: 'a-real-password' },
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'sims@acme-tracking.example',
        replyTo: 'ops@acme-tracking.example',
        to: 'carrier@example.com',
      }),
    );
  });

  it('names the missing account rather than failing obscurely', async () => {
    await expect(
      sendWithWorkspaceAccount(workspaceId, 'scheduleReport', {
        to: 'someone@example.com',
        subject: 'x',
        text: 'y',
      }),
    ).rejects.toThrow(/no scheduleReport e-mail account/);
  });
});
