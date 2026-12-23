import { z } from 'zod';

export const PAYMENT_REMINDER_PLACEHOLDERS = [
  'customerName',
  'invoiceNumber',
  'dueDate',
  'balance',
  'companyName',
] as const;

export type PaymentReminderPlaceholder =
  (typeof PAYMENT_REMINDER_PLACEHOLDERS)[number];

export type PaymentReminderValues = Record<PaymentReminderPlaceholder, string>;

export const DEFAULT_PAYMENT_REMINDER_SETTINGS = {
  enabled: false,
  days: [3, 7, 14],
  subject: 'Payment reminder for {{invoiceNumber}}',
  body: [
    'Hello {{customerName}},',
    '',
    'Invoice {{invoiceNumber}} was due on {{dueDate}} and has an outstanding balance of {{balance}}.',
    'Please arrange payment at your earliest convenience.',
    '',
    'Regards,',
    '{{companyName}}',
  ].join('\n'),
} as const satisfies PaymentReminderSettingsInput;

const templateText = (maximum: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maximum)
    .refine(
      (template) =>
        [...template.matchAll(/{{\s*([^{}]+?)\s*}}/g)].every((match) =>
          PAYMENT_REMINDER_PLACEHOLDERS.includes(
            match[1] as PaymentReminderPlaceholder,
          ),
        ),
      { message: 'Use only the listed payment reminder placeholders' },
    );

export const paymentReminderSettingsSchema = z.object({
  enabled: z.boolean(),
  days: z
    .array(z.number().int().min(0).max(365))
    .min(1)
    .max(12)
    .refine((days) => new Set(days).size === days.length, {
      message: 'Use each reminder day only once',
    })
    .transform((days) => [...days].sort((left, right) => left - right)),
  subject: templateText(200),
  body: templateText(10_000),
});

export type PaymentReminderSettings = z.infer<
  typeof paymentReminderSettingsSchema
>;
export type PaymentReminderSettingsInput = z.input<
  typeof paymentReminderSettingsSchema
>;

export const paymentReminderEntrySchema = z.object({
  dayOffset: z.number().int().min(0).max(365),
  queuedAt: z.iso.datetime(),
});

export const paymentReminderLogSchema = z.array(paymentReminderEntrySchema);

export type PaymentReminderEntry = z.infer<typeof paymentReminderEntrySchema>;
