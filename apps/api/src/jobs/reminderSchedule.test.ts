import { afterEach, describe, expect, it, vi } from 'vitest';
import { schedulePaymentReminders } from './reminderSchedule';

const { upsertJobScheduler } = vi.hoisted(() => ({
  upsertJobScheduler: vi.fn<() => Promise<void>>(),
}));

vi.mock('./queues', () => ({
  paymentReminderQueue: { upsertJobScheduler },
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe('payment reminder schedule', () => {
  it('registers the daily sweep with bounded backoff for same-day retries', async () => {
    await expect(schedulePaymentReminders()).resolves.toBeUndefined();
    expect(upsertJobScheduler).toHaveBeenCalledWith(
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
  });

  it('preserves the exact-offset recovery when registration is retried', async () => {
    upsertJobScheduler
      .mockRejectedValueOnce(new Error('Redis unavailable'))
      .mockResolvedValue();

    await expect(schedulePaymentReminders()).rejects.toThrow(
      'Redis unavailable',
    );
    await expect(schedulePaymentReminders()).resolves.toBeUndefined();
    expect(upsertJobScheduler).toHaveBeenCalledTimes(2);
  });
});
