import {
  type PaymentReminderSettings,
  type PaymentReminderValues,
  paymentReminderSettingsSchema,
} from '@fleeterp/contracts';
import { renderPaymentReminderTemplate } from '@fleeterp/shared';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import { invoice } from '#/db/schema/invoice';
import { workspaceProfile } from '#/db/schema/workspaceProfile';
import { formatDay, formatMoney } from '#/lib/format';
import { getProfile } from '#/modules/workspace/profileService';

import { asMoney } from './money';

const DAY_MS = 86_400_000;

/** Calendar days use UTC, matching invoice dates and the receivables reports. */
export const daysAfterInvoiceDue = (dueDate: Date, at: Date): number => {
  const dueDay = Date.UTC(
    dueDate.getUTCFullYear(),
    dueDate.getUTCMonth(),
    dueDate.getUTCDate(),
  );
  const currentDay = Date.UTC(
    at.getUTCFullYear(),
    at.getUTCMonth(),
    at.getUTCDate(),
  );

  return Math.floor((currentDay - dueDay) / DAY_MS);
};

export const buildPaymentReminderMessage = (
  settings: PaymentReminderSettings,
  values: PaymentReminderValues,
): { subject: string; body: string } => ({
  subject: renderPaymentReminderTemplate(settings.subject, values),
  body: renderPaymentReminderTemplate(settings.body, values),
});

/**
 * The last check before SMTP. A queued job can outlive a payment, credit note,
 * cancellation, settings change or customer opt-out; none of those may send.
 * The current customer address wins if it changed after the job was queued.
 */
export const paymentReminderDelivery = async (
  workspaceId: string,
  invoiceId: string,
  dayOffset: number,
  at = new Date(),
): Promise<{
  to: string;
  subject: string;
  body: string;
} | null> => {
  const [row] = await db
    .select({
      status: invoice.status,
      dueDate: invoice.dueDate,
      balanceDue: invoice.balanceDue,
      customerEmail: customer.email,
      customerEnabled: customer.paymentRemindersEnabled,
      settings: workspaceProfile.paymentReminders,
      customerName: customer.businessName,
      invoiceNumber: invoice.recordNumber,
    })
    .from(invoice)
    .innerJoin(
      customer,
      and(
        eq(customer.workspaceId, workspaceId),
        eq(customer.id, invoice.customerId),
      ),
    )
    .innerJoin(workspaceProfile, eq(workspaceProfile.workspaceId, workspaceId))
    .where(
      and(
        eq(invoice.workspaceId, workspaceId),
        eq(invoice.id, invoiceId),
        isNull(invoice.deletedAt),
        isNull(customer.deletedAt),
      ),
    )
    .limit(1);

  if (row === undefined || row.dueDate === null) return null;

  const settings = paymentReminderSettingsSchema.parse(row.settings);
  const balance = asMoney(row.balanceDue);
  const email = row.customerEmail?.trim();

  if (
    row.status !== 'posted' ||
    balance === null ||
    balance.amountMicros <= 0 ||
    !row.customerEnabled ||
    email === undefined ||
    email === '' ||
    !settings.enabled ||
    !settings.days.includes(dayOffset) ||
    daysAfterInvoiceDue(row.dueDate, at) < dayOffset
  ) {
    return null;
  }

  const profile = await getProfile(workspaceId);

  return {
    to: email,
    ...buildPaymentReminderMessage(settings, {
      customerName: row.customerName,
      invoiceNumber: row.invoiceNumber,
      dueDate: formatDay(row.dueDate, profile.locale),
      balance: formatMoney(balance, profile.locale),
      companyName: profile.name,
    }),
  };
};
