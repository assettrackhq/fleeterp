import { and, eq } from 'drizzle-orm';
import { createTransport, type Transporter } from 'nodemailer';

import { db } from '#/db/client';
import { workspaceEmailAccount } from '#/db/schema/workspaceProfile';
import { decryptSecret } from './crypto';

/**
 * Outbound mail, through the workspace's own SMTP account for the message type.
 *
 * One account per type is the legacy system's model and worth keeping: a
 * carrier's mail server accepts a request from the address it knows, and a
 * scheduled report going out from the same mailbox is what makes both look like
 * spam. The password is decrypted here, in the worker process, and never leaves
 * it.
 */
export type OutboundMessage = {
  to: string;
  cc?: string[];
  subject: string;
  text: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
};

const transporterFor = (account: {
  host: string;
  port: number;
  encryption: string;
  username: string | null;
  email: string;
  passwordCipher: string | null;
}): Transporter =>
  createTransport({
    host: account.host,
    port: account.port,
    secure: account.encryption === 'ssl',
    requireTLS: account.encryption === 'tls',
    auth:
      account.passwordCipher === null
        ? undefined
        : {
            user: account.username ?? account.email,
            pass: decryptSecret(account.passwordCipher),
          },
  });

export const sendWithWorkspaceAccount = async (
  workspaceId: string,
  accountType: string,
  message: OutboundMessage,
): Promise<{ messageId: string }> => {
  const [account] = await db
    .select()
    .from(workspaceEmailAccount)
    .where(
      and(
        eq(workspaceEmailAccount.workspaceId, workspaceId),
        eq(workspaceEmailAccount.type, accountType as 'simActivationRequest'),
      ),
    )
    .limit(1);

  if (account === undefined) {
    throw new Error(
      `This workspace has no ${accountType} e-mail account configured`,
    );
  }

  const info = await transporterFor(account).sendMail({
    from: account.email,
    replyTo: account.replyTo ?? undefined,
    to: message.to,
    cc: message.cc,
    subject: message.subject,
    text: message.text,
    attachments: message.attachments,
  });

  return { messageId: String(info.messageId) };
};
