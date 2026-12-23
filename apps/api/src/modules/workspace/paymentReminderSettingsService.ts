import {
  DEFAULT_PAYMENT_REMINDER_SETTINGS,
  type PaymentReminderSettings,
  type PaymentReminderSettingsInput,
  paymentReminderSettingsSchema,
} from '@fleeterp/contracts';
import { eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { workspaceProfile } from '#/db/schema/workspaceProfile';

export const getPaymentReminderSettings = async (
  workspaceId: string,
): Promise<PaymentReminderSettings> => {
  const [row] = await db
    .select({ settings: workspaceProfile.paymentReminders })
    .from(workspaceProfile)
    .where(eq(workspaceProfile.workspaceId, workspaceId))
    .limit(1);

  return paymentReminderSettingsSchema.parse(
    row?.settings ?? DEFAULT_PAYMENT_REMINDER_SETTINGS,
  );
};

export const updatePaymentReminderSettings = async (
  workspaceId: string,
  userId: string,
  input: PaymentReminderSettingsInput,
): Promise<PaymentReminderSettings> => {
  const settings = paymentReminderSettingsSchema.parse(input);

  await db
    .insert(workspaceProfile)
    .values({
      workspaceId,
      // Saved before the company form: billing stays unset until the company
      // chooses its currency and tax.
      currencyCode: '',
      locale: '',
      timeZone: '',
      taxName: '',
      paymentReminders: settings,
      createdBy: userId,
      updatedBy: userId,
    })
    .onConflictDoUpdate({
      target: workspaceProfile.workspaceId,
      set: { paymentReminders: settings, updatedBy: userId },
    });

  return settings;
};
