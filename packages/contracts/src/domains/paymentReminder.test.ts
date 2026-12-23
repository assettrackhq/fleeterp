import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAYMENT_REMINDER_SETTINGS,
  paymentReminderSettingsSchema,
} from './paymentReminder';

describe('payment reminder settings', () => {
  it('is disabled by default and supplies useful editable text', () => {
    expect(DEFAULT_PAYMENT_REMINDER_SETTINGS.enabled).toBe(false);
    expect(
      paymentReminderSettingsSchema.parse(DEFAULT_PAYMENT_REMINDER_SETTINGS),
    ).toMatchObject({ enabled: false, days: [3, 7, 14] });
  });

  it('sorts offsets and accepts a reminder on the due date', () => {
    expect(
      paymentReminderSettingsSchema.parse({
        ...DEFAULT_PAYMENT_REMINDER_SETTINGS,
        days: [14, 0, 3],
      }).days,
    ).toEqual([0, 3, 14]);
  });

  it.each([[[]], [[1, 1]], [[-1]], [[366]]])(
    'rejects invalid day offsets %j',
    (days) => {
      expect(
        paymentReminderSettingsSchema.safeParse({
          ...DEFAULT_PAYMENT_REMINDER_SETTINGS,
          days,
        }).success,
      ).toBe(false);
    },
  );

  it('rejects unknown template placeholders', () => {
    expect(
      paymentReminderSettingsSchema.safeParse({
        ...DEFAULT_PAYMENT_REMINDER_SETTINGS,
        body: 'Balance: {{amount}}',
      }).success,
    ).toBe(false);
  });
});
