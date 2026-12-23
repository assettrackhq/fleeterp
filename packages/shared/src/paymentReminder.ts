import {
  PAYMENT_REMINDER_PLACEHOLDERS,
  type PaymentReminderPlaceholder,
  type PaymentReminderValues,
} from '@fleeterp/contracts';

const isPlaceholder = (value: string): value is PaymentReminderPlaceholder =>
  PAYMENT_REMINDER_PLACEHOLDERS.includes(value as PaymentReminderPlaceholder);

/** Unknown tokens stay visible rather than silently becoming blank text. */
export const renderPaymentReminderTemplate = (
  template: string,
  values: PaymentReminderValues,
): string =>
  template.replace(/{{\s*([^{}]+?)\s*}}/g, (token, name: string) =>
    isPlaceholder(name) ? values[name] : token,
  );
