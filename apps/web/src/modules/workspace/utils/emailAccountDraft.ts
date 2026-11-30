import type {
  EmailAccount,
  EmailAccountType,
  EmailAccountUpsert,
} from '@fleeterp/contracts';

/**
 * Everything about an SMTP account except its password. The password is never
 * read back from the server, so it cannot be part of the draft an edit starts
 * from — see `EmailAccountDialog`.
 */
export type EmailAccountDraft = Omit<EmailAccountUpsert, 'password'>;

export const toEmailAccountDraft = (
  type: EmailAccountType,
  account?: EmailAccount,
): EmailAccountDraft =>
  account === undefined
    ? {
        type,
        email: '',
        replyTo: null,
        username: null,
        host: '',
        port: 587,
        encryption: 'tls',
      }
    : {
        type,
        email: account.email,
        replyTo: account.replyTo,
        username: account.username,
        host: account.host,
        port: account.port,
        encryption: account.encryption,
      };
