import {
  DEFAULT_PAYMENT_REMINDER_SETTINGS,
  type PaymentReminderSettings,
} from '@fleeterp/contracts';
import { and, eq } from 'drizzle-orm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { db } from '#/db/client';
import { activityLog } from '#/db/schema/activityLog';
import { organization } from '#/db/schema/auth';
import { creditNote, creditNoteLine } from '#/db/schema/creditNote';
import { customer } from '#/db/schema/customer';
import { invoice } from '#/db/schema/invoice';
import { payment } from '#/db/schema/payment';
import { workspaceProfile as workspaceProfileTable } from '#/db/schema/workspaceProfile';
import type { MailJob } from '#/jobs/queues';
import {
  queueWorkspacePaymentReminders,
  sweepPaymentReminderWorkspaces,
} from '#/jobs/reminders';
import { create } from '#/metadata/recordMutationService';
import { postCreditNote } from '#/modules/sales/creditNotePosting';
import { raiseCreditNote } from '#/modules/sales/creditNotes';
import { payInvoice, postInvoice } from '#/modules/sales/invoicePosting';
import { paymentReminderDelivery } from '#/modules/sales/paymentReminder';
import {
  getPaymentReminderSettings,
  updatePaymentReminderSettings,
} from '#/modules/workspace/paymentReminderSettingsService';
import { upsertEmailAccount } from '#/modules/workspace/profileService';
import {
  makeCustomer,
  makeInvoice,
  makeLine,
  makeProduct,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const { add, addBulk } = vi.hoisted(() => ({
  add: vi.fn(),
  addBulk: vi.fn(),
}));

vi.mock('#/jobs/queues', () => ({
  mailQueue: { add },
  paymentReminderQueue: { addBulk },
}));

const AT = new Date('2026-06-17T03:00:00.000Z');
const ENABLE: PaymentReminderSettings = {
  ...DEFAULT_PAYMENT_REMINDER_SETTINGS,
  enabled: true,
  days: [3],
};

describe('invoice payment reminders', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let customerId: string;
  let productId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);
    await db.insert(organization).values({
      id: workspaceId,
      name: 'Northline Mobility',
      slug: `reminders-${workspaceId}`,
      createdAt: new Date(),
    });
    await db
      .update(workspaceProfileTable)
      .set({
        locale: 'en-US',
        currencyCode: 'USD',
        timeZone: 'UTC',
        taxName: 'Sales tax',
      })
      .where(eq(workspaceProfileTable.workspaceId, workspaceId));
    const party = await makeCustomer(context, {
      businessName: 'Hansen Logistics',
      email: 'accounts@hansen.example',
    });
    const product = await makeProduct(context, {
      price: { amountMicros: 1_250_000_000, currencyCode: 'USD' },
    });
    customerId = String(party.id);
    productId = String(product.id);
    await upsertEmailAccount(workspaceId, context.userId, {
      type: 'billing',
      email: 'billing@northline.example',
      replyTo: null,
      username: 'billing',
      host: 'smtp.northline.example',
      port: 587,
      encryption: 'tls',
      password: 'test-password',
    });
  });

  beforeEach(async () => {
    add.mockReset().mockResolvedValue({});
    addBulk.mockReset().mockResolvedValue([]);
    await db
      .delete(creditNoteLine)
      .where(eq(creditNoteLine.workspaceId, workspaceId));
    await db.delete(creditNote).where(eq(creditNote.workspaceId, workspaceId));
    await db.delete(payment).where(eq(payment.workspaceId, workspaceId));
    await db.delete(invoice).where(eq(invoice.workspaceId, workspaceId));
    await db
      .delete(workspaceProfileTable)
      .where(eq(workspaceProfileTable.workspaceId, workspaceId));
    await db
      .update(customer)
      .set({ paymentRemindersEnabled: true })
      .where(eq(customer.workspaceId, workspaceId));
    await updatePaymentReminderSettings(workspaceId, context.userId, ENABLE);
    await db
      .update(workspaceProfileTable)
      .set({
        currencyCode: 'USD',
        locale: 'en-US',
        timeZone: 'UTC',
        taxName: 'Sales tax',
        taxRateBps: 1000,
      })
      .where(eq(workspaceProfileTable.workspaceId, workspaceId));
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const postedInvoice = async (
    dueDate: string,
    values: Partial<typeof invoice.$inferInsert> = {},
  ) => {
    const draft = await makeInvoice(context, { customerId });
    await makeLine(context, 'invoice-lines', {
      documentId: draft.id,
      productId,
      quantity: 1,
    });
    const id = String(draft.id);
    await postInvoice(context, id);
    await db
      .update(invoice)
      .set({ dueDate: new Date(`${dueDate}T00:00:00.000Z`), ...values })
      .where(and(eq(invoice.workspaceId, workspaceId), eq(invoice.id, id)));
    return id;
  };

  it('defaults off, validates and saves settings independently of the profile', async () => {
    await db
      .delete(workspaceProfileTable)
      .where(eq(workspaceProfileTable.workspaceId, workspaceId));
    expect(await getPaymentReminderSettings(workspaceId)).toEqual(
      DEFAULT_PAYMENT_REMINDER_SETTINGS,
    );
    expect(await queueWorkspacePaymentReminders(workspaceId, AT)).toBe(0);
    expect(add).not.toHaveBeenCalled();

    expect(DEFAULT_PAYMENT_REMINDER_SETTINGS.days).toEqual([3, 7, 14]);
    const settings = await updatePaymentReminderSettings(
      workspaceId,
      context.userId,
      {
        ...DEFAULT_PAYMENT_REMINDER_SETTINGS,
        days: [14, 0, 3],
      },
    );
    expect(settings.enabled).toBe(false);
    expect(settings.days).toEqual([0, 3, 14]);
  });

  it('queues on the due date and the chosen offset with rendered text and a PDF', async () => {
    await updatePaymentReminderSettings(workspaceId, context.userId, {
      ...ENABLE,
      days: [0, 3],
    });
    const overdueId = await postedInvoice('2026-06-14');
    const onDueDateId = await postedInvoice('2026-06-17');
    await postedInvoice('2026-06-15');
    await postedInvoice('2026-06-18');

    expect(await queueWorkspacePaymentReminders(workspaceId, AT)).toBe(2);
    const job = add.mock.calls.find((call) =>
      String(call[2]?.jobId).includes(overdueId),
    );
    expect(job?.[2]).toMatchObject({
      jobId: `invoice-reminder:${overdueId}:3`,
      attempts: 3,
    });
    expect(job?.[1]).toMatchObject({
      workspaceId,
      accountType: 'billing',
      to: 'accounts@hansen.example',
      subject: 'Payment reminder for TP-INV000001',
      attachment: { kind: 'document' },
      paymentReminder: { dayOffset: 3 },
    } satisfies Partial<MailJob>);
    expect((job?.[1] as MailJob | undefined)?.body).toContain(
      'Hansen Logistics',
    );
    expect((job?.[1] as MailJob | undefined)?.body).toContain('Jun 14, 2026');
    expect((job?.[1] as MailJob | undefined)?.body).toContain('$1,375.00');
    expect(add).toHaveBeenCalledTimes(2);

    const [saved] = await db
      .select()
      .from(invoice)
      .where(eq(invoice.id, overdueId));
    expect(saved?.paymentReminders).toHaveLength(1);
    expect(
      add.mock.calls.some((call) =>
        String(call[2]?.jobId).includes(onDueDateId),
      ),
    ).toBe(true);
    await expect(
      Promise.all([
        queueWorkspacePaymentReminders(workspaceId, AT),
        queueWorkspacePaymentReminders(workspaceId, AT),
      ]),
    ).resolves.toEqual([0, 0]);
    expect(add).toHaveBeenCalledTimes(2);
  });

  it('renders the remaining balance when payment arrives after queueing', async () => {
    const id = await postedInvoice('2026-06-14');
    expect(await queueWorkspacePaymentReminders(workspaceId, AT)).toBe(1);
    expect(add.mock.calls[0]?.[1].body).toContain('$1,375.00');

    await create(context, {
      objectName: 'payments',
      values: {
        invoiceId: id,
        amount: { amountMicros: 500_000_000, currencyCode: 'USD' },
        paymentDate: '2026-06-17',
      },
    });
    const delivery = await paymentReminderDelivery(workspaceId, id, 3);

    expect(delivery?.to).toBe('accounts@hansen.example');
    expect(delivery?.body).toContain('$875.00');
    expect(delivery?.body).not.toContain('$1,375.00');
  });

  it('isolates a failed invoice so a BullMQ retry can finish the sweep', async () => {
    const failedId = await postedInvoice('2026-06-14');
    await postedInvoice('2026-06-14');
    add.mockImplementation(async (name: string) => {
      if (name.includes(failedId)) throw new Error('Redis offline');
      return {};
    });

    await expect(
      queueWorkspacePaymentReminders(workspaceId, AT),
    ).rejects.toThrow('Some invoice payment reminders could not be queued');
    expect(add).toHaveBeenCalledTimes(2);

    add.mockReset().mockResolvedValue({});
    await expect(queueWorkspacePaymentReminders(workspaceId, AT)).resolves.toBe(
      1,
    );
    expect(add.mock.calls[0]?.[2]?.jobId).toBe(
      `invoice-reminder:${failedId}:3`,
    );
  });

  it('stops for payment, canceled credit, and customer opt-out', async () => {
    const paidId = await postedInvoice('2026-06-14');
    await payInvoice(context, paidId);
    const creditedId = await postedInvoice('2026-06-14');
    const credit = await raiseCreditNote(context, creditedId);
    await postCreditNote(context, credit.creditNoteId);
    const canceledId = await postedInvoice('2026-06-14', {
      status: 'canceled',
      balanceDue: null,
    });
    const zeroId = await postedInvoice('2026-06-14', {
      balanceDue: { amountMicros: 0, currencyCode: 'USD' },
    });
    const optedOut = await makeCustomer(context, {
      businessName: 'Opted Out Logistics',
      email: 'accounts@opted-out.example',
      paymentRemindersEnabled: false,
    });
    const optedId = await postedInvoice('2026-06-14', {
      customerId: String(optedOut.id),
    });
    await postedInvoice('2026-06-14', { status: 'unposted' });

    expect(await queueWorkspacePaymentReminders(workspaceId, AT)).toBe(0);
    for (const id of [paidId, creditedId, canceledId, zeroId, optedId]) {
      expect(await paymentReminderDelivery(workspaceId, id, 3)).toBeNull();
    }
    expect(add).not.toHaveBeenCalled();
  });

  it('writes history and rolls back both the claim and history if Redis fails', async () => {
    const id = await postedInvoice('2026-06-14');
    add.mockRejectedValueOnce(new Error('Redis offline'));
    await expect(
      queueWorkspacePaymentReminders(workspaceId, AT),
    ).rejects.toThrow('Some invoice payment reminders could not be queued');
    const [afterFailure] = await db
      .select({ reminders: invoice.paymentReminders })
      .from(invoice)
      .where(eq(invoice.id, id));
    expect(afterFailure?.reminders).toEqual([]);
    expect(await historyCount(id)).toBe(0);

    expect(await queueWorkspacePaymentReminders(workspaceId, AT)).toBe(1);
    expect(await historyCount(id)).toBe(1);
    const rows = await db
      .select()
      .from(activityLog)
      .where(
        and(eq(activityLog.recordId, id), eq(activityLog.action, 'updated')),
      );
    const entry = rows.find(
      (row) =>
        typeof row.changes === 'object' &&
        row.changes !== null &&
        Object.hasOwn(row.changes, 'paymentReminders'),
    );
    expect(entry?.changes).toMatchObject({
      paymentReminders: { to: [{ dayOffset: 3 }] },
    });
  });

  it('enqueues only enabled workspaces independently', async () => {
    await sweepPaymentReminderWorkspaces();
    expect(addBulk).toHaveBeenCalledWith([
      {
        name: 'remind-workspace',
        data: { workspaceId },
        opts: expect.objectContaining({ attempts: 3 }),
      },
    ]);
  });

  const historyCount = async (recordId: string): Promise<number> =>
    (
      await db
        .select({ id: activityLog.id, changes: activityLog.changes })
        .from(activityLog)
        .where(
          and(
            eq(activityLog.workspaceId, workspaceId),
            eq(activityLog.recordId, recordId),
          ),
        )
    ).filter(
      (entry) =>
        typeof entry.changes === 'object' &&
        entry.changes !== null &&
        Object.hasOwn(entry.changes, 'paymentReminders'),
    ).length;
});
