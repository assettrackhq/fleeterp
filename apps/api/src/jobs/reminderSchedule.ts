import { paymentReminderQueue } from './queues';

/** Exact-day offsets need a same-day retry when the workspace sweep itself fails. */
export const schedulePaymentReminders = async (): Promise<void> => {
  await paymentReminderQueue.upsertJobScheduler(
    'daily-payment-reminders',
    { pattern: '0 3 * * *' },
    {
      name: 'sweep',
      opts: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 60_000 },
      },
    },
  );
};
