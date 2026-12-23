import { describe, expect, it } from 'vitest';

import {
  buildPaymentReminderMessage,
  daysAfterInvoiceDue,
} from './paymentReminder';

const settings = {
  enabled: true,
  days: [3],
  subject: 'Payment reminder for {{invoiceNumber}}',
  body: 'Hello {{ customerName }}, {{balance}} is due {{dueDate}}. — {{companyName}}',
};

describe('invoice payment reminders', () => {
  it('uses the UTC calendar day, never a rolling 24-hour window', () => {
    expect(
      daysAfterInvoiceDue(
        new Date('2026-06-14T00:00:00.000Z'),
        new Date('2026-06-17T00:00:00.000Z'),
      ),
    ).toBe(3);
    expect(
      daysAfterInvoiceDue(
        new Date('2026-06-14T00:00:00.000Z'),
        new Date('2026-06-17T23:59:59.000Z'),
      ),
    ).toBe(3);
    expect(
      daysAfterInvoiceDue(
        new Date('2026-06-18T00:00:00.000Z'),
        new Date('2026-06-17T03:00:00.000Z'),
      ),
    ).toBe(-1);
  });

  it('renders named placeholders without changing other text', () => {
    expect(
      buildPaymentReminderMessage(settings, {
        customerName: 'Hansen Logistics',
        invoiceNumber: 'INV-0007',
        dueDate: '14 Jun 2026',
        balance: '$1,250.00',
        companyName: 'Northline Mobility',
      }),
    ).toEqual({
      subject: 'Payment reminder for INV-0007',
      body: 'Hello Hansen Logistics, $1,250.00 is due 14 Jun 2026. — Northline Mobility',
    });
  });
});
