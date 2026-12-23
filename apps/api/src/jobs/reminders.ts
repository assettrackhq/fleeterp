import {
  paymentReminderLogSchema,
  paymentReminderSettingsSchema,
} from '@fleeterp/contracts';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';

import { db } from '#/db/client';
import { customer } from '#/db/schema/customer';
import { invoice } from '#/db/schema/invoice';
import { workspaceProfile } from '#/db/schema/workspaceProfile';
import { formatDay, formatMoney } from '#/lib/format';
import { logger } from '#/lib/logger';
import { recordActivityIn } from '#/metadata/activityService';
import type { Tx } from '#/metadata/recordNumbering';
import { asMoney } from '#/modules/sales/money';
import {
  buildPaymentReminderMessage,
  daysAfterInvoiceDue,
} from '#/modules/sales/paymentReminder';
import { openReceivables } from '#/modules/sales/reports/receivables';
import { getPaymentReminderSettings } from '#/modules/workspace/paymentReminderSettingsService';
import {
  getProfile,
  requireEmailAccount,
} from '#/modules/workspace/profileService';
import { mailQueue, paymentReminderQueue } from './queues';

const PAYMENT_REMINDER_ACTOR_ID = '00000000-0000-0000-0000-000000000000';
const DAY_MS = 86_400_000;

const nextUtcDay = (at: Date): Date =>
  new Date(
    Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()) + DAY_MS,
  );

const claimAndQueue = async (
  workspaceId: string,
  invoiceId: string,
  dayOffset: number,
  at: Date,
  companyName: string,
  locale: string,
): Promise<boolean> =>
  db.transaction(async (tx: Tx) => {
    const [row] = await tx
      .select({
        id: invoice.id,
        recordNumber: invoice.recordNumber,
        status: invoice.status,
        dueDate: invoice.dueDate,
        balanceDue: invoice.balanceDue,
        reminders: invoice.paymentReminders,
        customerName: customer.businessName,
        customerEmail: customer.email,
        customerEnabled: customer.paymentRemindersEnabled,
        settings: workspaceProfile.paymentReminders,
      })
      .from(invoice)
      .innerJoin(
        customer,
        and(
          eq(customer.workspaceId, workspaceId),
          eq(customer.id, invoice.customerId),
        ),
      )
      .innerJoin(
        workspaceProfile,
        eq(workspaceProfile.workspaceId, workspaceId),
      )
      .where(
        and(
          eq(invoice.workspaceId, workspaceId),
          eq(invoice.id, invoiceId),
          isNull(invoice.deletedAt),
          isNull(customer.deletedAt),
        ),
      )
      .limit(1)
      .for('update');

    if (row === undefined || row.dueDate === null) return false;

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
      return false;
    }

    const previous = paymentReminderLogSchema.parse(row.reminders);
    if (previous.some((entry) => entry.dayOffset === dayOffset)) return false;

    const paymentReminders = [
      ...previous,
      { dayOffset, queuedAt: at.toISOString() },
    ];

    await tx
      .update(invoice)
      .set({
        paymentReminders,
        updatedBy: PAYMENT_REMINDER_ACTOR_ID,
      })
      .where(
        and(eq(invoice.workspaceId, workspaceId), eq(invoice.id, invoiceId)),
      );

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName: 'invoices',
        recordId: invoiceId,
        action: 'updated',
        changes: {
          paymentReminders: { from: previous, to: paymentReminders },
        },
        actorId: PAYMENT_REMINDER_ACTOR_ID,
      },
    ]);

    const { subject, body } = buildPaymentReminderMessage(settings, {
      customerName: row.customerName,
      invoiceNumber: row.recordNumber,
      dueDate: formatDay(row.dueDate, locale),
      balance: formatMoney(balance, locale),
      companyName,
    });

    // As with carrier requests, a Redis failure rolls back the claim and its
    // history. The deterministic id also protects a retry after a commit error.
    await mailQueue.add(
      `invoice-reminder:${invoiceId}:${String(dayOffset)}`,
      {
        workspaceId,
        accountType: 'billing',
        to: email,
        cc: [],
        subject,
        body,
        objectName: 'invoices',
        recordId: invoiceId,
        attachment: { kind: 'document' },
        paymentReminder: { dayOffset },
        requestedBy: PAYMENT_REMINDER_ACTOR_ID,
      },
      {
        jobId: `invoice-reminder:${invoiceId}:${String(dayOffset)}`,
        attempts: 3,
        backoff: { type: 'exponential', delay: 60_000 },
      },
    );

    return true;
  });

export const queueWorkspacePaymentReminders = async (
  workspaceId: string,
  at = new Date(),
): Promise<number> => {
  const [settings, profile] = await Promise.all([
    getPaymentReminderSettings(workspaceId),
    getProfile(workspaceId),
  ]);

  if (!settings.enabled) return 0;

  await requireEmailAccount(workspaceId, 'billing');

  const candidates = await db
    .select({ id: invoice.id, dueDate: invoice.dueDate })
    .from(invoice)
    .innerJoin(
      customer,
      and(
        eq(customer.workspaceId, workspaceId),
        eq(customer.id, invoice.customerId),
      ),
    )
    .where(
      and(
        openReceivables(workspaceId),
        isNull(customer.deletedAt),
        eq(customer.paymentRemindersEnabled, true),
        isNotNull(invoice.dueDate),
        sql`${invoice.dueDate} < ${nextUtcDay(at).toISOString()}`,
      ),
    );

  let queued = 0;
  const failures: unknown[] = [];

  for (const candidate of candidates) {
    if (candidate.dueDate === null) continue;

    const dayOffset = daysAfterInvoiceDue(candidate.dueDate, at);
    if (!settings.days.includes(dayOffset)) continue;

    try {
      if (
        await claimAndQueue(
          workspaceId,
          candidate.id,
          dayOffset,
          at,
          profile.name,
          profile.locale,
        )
      ) {
        queued += 1;
      }
    } catch (error: unknown) {
      failures.push(error);
      logger.error(
        { err: error, workspaceId, invoiceId: candidate.id, dayOffset },
        'could not queue invoice payment reminder',
      );
    }
  }

  // BullMQ retries this workspace on the same calendar-day schedule. Successful
  // claims skip themselves, so a failed invoice cannot hold back its neighbors.
  if (failures.length > 0) {
    throw new AggregateError(
      failures,
      'Some invoice payment reminders could not be queued',
    );
  }

  return queued;
};

/** Enabled workspaces fail independently in their own queue jobs. */
export const sweepPaymentReminderWorkspaces = async (): Promise<number> => {
  const workspaces = await db
    .select({ id: workspaceProfile.workspaceId })
    .from(workspaceProfile)
    .where(
      sql`coalesce((${workspaceProfile.paymentReminders} ->> 'enabled')::boolean, false)`,
    );

  await paymentReminderQueue.addBulk(
    workspaces.map((workspace) => ({
      name: 'remind-workspace',
      data: { workspaceId: workspace.id },
      opts: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 60_000 },
      },
    })),
  );

  return workspaces.length;
};
