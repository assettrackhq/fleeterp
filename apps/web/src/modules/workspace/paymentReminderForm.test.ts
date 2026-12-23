import { DEFAULT_PAYMENT_REMINDER_SETTINGS } from '@fleeterp/contracts';
import { describe, expect, it } from 'vitest';

import {
  parseReminderDays,
  paymentReminderFormError,
  samplePaymentReminderMessage,
} from './paymentReminderForm';

describe('payment reminder settings form', () => {
  it('preserves zero and accepts comma-separated whole days', () => {
    expect(parseReminderDays('0, 3, 7, 14')).toEqual([0, 3, 7, 14]);
    expect(() => parseReminderDays('3, tomorrow')).toThrow(
      'Enter whole-number days separated by commas',
    );
    expect(() => parseReminderDays('')).toThrow('Enter whole-number days');
  });

  it('renders all placeholders in the local sample', () => {
    const sample = samplePaymentReminderMessage(
      DEFAULT_PAYMENT_REMINDER_SETTINGS,
    );
    expect(sample.subject).toBe('Payment reminder for INV-00042');
    expect(sample.body).toContain('Hansen Logistics');
    expect(sample.body).toContain('15 Jun 2026');
    expect(sample.body).toContain('€1,250.00');
    expect(sample.body).toContain('Northline Mobility');
  });

  it('exposes validation errors to the form', () => {
    expect(paymentReminderFormError(new Error('Invalid day'))).toBe(
      'Invalid day',
    );
    expect(
      paymentReminderFormError({
        issues: [{ message: 'Use a listed placeholder' }],
      }),
    ).toBe('Use a listed placeholder');
  });
});
