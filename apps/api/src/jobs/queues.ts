import type { EmailAccountType, RecordExport } from '@fleeterp/contracts';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

import { env } from '#/lib/env';

/**
 * Work that must not happen inside a request (stack/03-backend.md).
 *
 * A carrier request that takes eight seconds to hand to an SMTP server must not
 * be holding a request open, and a PDF render must not delay it. They are
 * separate queues rather than one because their retry policies differ: a failed
 * mail is retried, a failed export is not — the user will press the button
 * again.
 */
/**
 * One client, constructed here rather than described to BullMQ as options:
 * under ESM, BullMQ 6 cannot load its optional `ioredis` dependency itself and
 * wants a client instance.
 *
 * `lazyConnect` is what lets the API import this module without opening a
 * socket — a record write must not need Redis to be up, only the two actions
 * that queue something do. `maxRetriesPerRequest: null` is BullMQ's
 * requirement: a blocking command must not be aborted mid-wait.
 */
export const connection = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: null,
});

/**
 * What goes with a message, described rather than rendered: the worker builds
 * it when it sends, because a render is CPU and the request that queued the
 * mail must not wait on it (`jobs/mailAttachments.ts`).
 */
export type MailAttachment =
  // The record's printed PDF.
  | { kind: 'document' }
  // A list, exactly as the export button would produce it.
  | { kind: 'records'; query: RecordExport };

export type MailJob = {
  workspaceId: string;
  // Which of the workspace's SMTP accounts to send through.
  accountType: EmailAccountType;
  to: string;
  cc: string[];
  subject: string;
  body: string;
  // What the message is about, so a failure can be traced to a document.
  objectName: string;
  recordId: string;
  attachment?: MailAttachment;
  // Automatic reminders are rechecked immediately before they are sent.
  paymentReminder?: { dayOffset: number };
  // Who queued it, told in their feed if it cannot be sent in the end.
  requestedBy: string;
};

/**
 * A subscription that only bills when someone presses a button is not a
 * subscription. This is the one job in the product nobody starts: it wakes up,
 * finds what is due and raises the invoices.
 */
export type BillingJob = {
  // One workspace per job, so a tenant whose data is wrong cannot hold up
  // another tenant's billing. The scheduler fans out; this carries one.
  workspaceId: string;
};

/** One workspace's overdue invoices, checked against its reminder settings. */
export type PaymentReminderJob = { workspaceId: string };

export const MAIL_ATTEMPTS = 3;

/**
 * Two queues, for the two things that must not happen inside a request.
 *
 * `report` and `export` are named in stack/03-backend.md and are not declared
 * here: a queue nothing adds to and nothing consumes is a connection held open
 * to prove a point. Each is four lines the day something drives it.
 */
export const mailQueue = new Queue<MailJob>('mail', {
  connection,
  prefix: env.BULLMQ_PREFIX,
  // An SMTP server that is down for a minute is the common failure; three
  // tries a few minutes apart ride it out before anyone is told.
  defaultJobOptions: {
    attempts: MAIL_ATTEMPTS,
    backoff: { type: 'exponential', delay: 60_000 },
  },
});

export const billingQueue = new Queue<BillingJob | Record<string, never>>(
  'billing',
  { connection, prefix: env.BULLMQ_PREFIX },
);

export const paymentReminderQueue = new Queue<
  PaymentReminderJob | Record<string, never>
>('payment-reminders', { connection, prefix: env.BULLMQ_PREFIX });

/** Who the nightly run writes as. Not a person, and it should not look like one. */
export const BILLING_ACTOR_ID = '00000000-0000-0000-0000-000000000000';
