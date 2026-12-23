import type { PaymentReminderSettings } from '@fleeterp/contracts';
import { renderPaymentReminderTemplate } from '@fleeterp/shared';

export const paymentReminderFormError = (value: unknown): string => {
  if (value instanceof Error && value.message !== '') return value.message;
  const first = (value as { issues?: { message?: string }[] }).issues?.[0];
  return first?.message ?? 'Check the payment reminder settings';
};

export const parseReminderDays = (value: string): number[] => {
  const days = value
    .split(',')
    .map((day) => day.trim())
    .filter((day) => day !== '')
    .map(Number);

  if (days.length === 0 || days.some((day) => !Number.isInteger(day))) {
    throw new Error('Enter whole-number days separated by commas');
  }

  return days;
};

export const samplePaymentReminderMessage = (
  settings: PaymentReminderSettings,
): { subject: string; body: string } => ({
  subject: renderPaymentReminderTemplate(settings.subject, {
    customerName: 'Hansen Logistics',
    invoiceNumber: 'INV-00042',
    dueDate: '15 Jun 2026',
    balance: '€1,250.00',
    companyName: 'Northline Mobility',
  }),
  body: renderPaymentReminderTemplate(settings.body, {
    customerName: 'Hansen Logistics',
    invoiceNumber: 'INV-00042',
    dueDate: '15 Jun 2026',
    balance: '€1,250.00',
    companyName: 'Northline Mobility',
  }),
});
