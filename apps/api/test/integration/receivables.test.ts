import { and, asc, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '#/db/client';
import { creditNoteLine } from '#/db/schema/creditNote';
import { create, remove, update } from '#/metadata/recordMutationService';
import { getById } from '#/metadata/recordService';
import { postCreditNote } from '#/modules/sales/creditNotePosting';
import { raiseCreditNote } from '#/modules/sales/creditNotes';
import { payInvoice, postInvoice } from '#/modules/sales/invoicePosting';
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

/** Kina, in micros. */
const pgk = (amount: number) => ({
  amountMicros: amount * 1_000_000,
  currencyCode: 'PGK',
});

describe('what an invoice is owed and paid', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let productId: string;
  let customerId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);
    productId = String((await makeProduct(context)).id);
    customerId = String((await makeCustomer(context)).id);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  /** An invoice with one line per quantity given, 440.00 a unit with GST. */
  const draftInvoice = async (...quantities: number[]) => {
    const invoice = await makeInvoice(context, { customerId });

    for (const quantity of quantities) {
      await makeLine(context, 'invoice-lines', {
        documentId: invoice.id,
        productId,
        quantity,
      });
    }

    return String(invoice.id);
  };

  const postedInvoice = async (...quantities: number[]) => {
    const invoiceId = await draftInvoice(...quantities);

    await postInvoice(context, invoiceId);

    return invoiceId;
  };

  const invoiceRow = (invoiceId: string) =>
    getById(workspaceId, 'invoices', invoiceId);

  const pay = (invoiceId: string, values: Record<string, unknown> = {}) =>
    create(context, {
      objectName: 'payments',
      values: { invoiceId, ...values },
    });

  it('falls due its customer’s term after its date, restamped when the date moves', async () => {
    // The fixture customer pays in 26 days.
    const invoice = await makeInvoice(context, {
      customerId,
      invoiceDate: '2026-09-01',
    });

    expect(invoice.dueDate).toBe('2026-09-27');

    const moved = await update(context, {
      objectName: 'invoices',
      recordId: String(invoice.id),
      values: { invoiceDate: '2026-09-10' },
    });

    expect(moved.dueDate).toBe('2026-10-06');
  });

  it('owes nothing as a draft and the total from the posting', async () => {
    const invoiceId = await draftInvoice(2);

    expect((await invoiceRow(invoiceId))?.balanceDue).toBeNull();

    await postInvoice(context, invoiceId);

    const posted = await invoiceRow(invoiceId);

    expect(posted?.balanceDue).toEqual(pgk(880));
    expect(posted?.amountPaid).toEqual(pgk(0));
  });

  it('is paid by what its payments add up to, and reopens when one goes', async () => {
    const invoiceId = await postedInvoice(2);

    const part = await pay(invoiceId, {
      amount: pgk(300),
      paymentDate: '2026-09-10',
    });

    expect(part.customerId).toMatchObject({ id: customerId });
    expect(await invoiceRow(invoiceId)).toMatchObject({
      status: 'posted',
      balanceDue: pgk(580),
    });

    // Left empty, a payment is the balance — what "Mark paid" writes. The
    // invoice was paid on the day the last of it arrived.
    const rest = await pay(invoiceId, { paymentDate: '2026-09-20' });

    expect(rest.amount).toEqual(pgk(580));

    const paid = await invoiceRow(invoiceId);

    expect(paid).toMatchObject({ status: 'paid', balanceDue: pgk(0) });
    expect(String(paid?.paidAt)).toMatch(/^2026-09-20/);

    await remove(context, {
      objectName: 'payments',
      recordIds: [String(part.id)],
    });

    expect(await invoiceRow(invoiceId)).toMatchObject({
      status: 'posted',
      balanceDue: pgk(300),
      paidAt: null,
    });
  });

  it('marks paid with one payment for the balance', async () => {
    const invoiceId = await postedInvoice(1);

    expect((await payInvoice(context, invoiceId)).status).toBe('paid');
    expect((await invoiceRow(invoiceId))?.amountPaid).toEqual(pgk(440));
  });

  it('refuses a payment on a draft, beyond the balance, or moved away', async () => {
    const draft = await draftInvoice(1);

    await expect(pay(draft)).rejects.toThrow(
      /only a posted invoice takes a payment/,
    );

    const invoiceId = await postedInvoice(1);

    await expect(pay(invoiceId, { amount: pgk(441) })).rejects.toThrow(
      /more than the balance due/,
    );

    const payment = await pay(invoiceId, { amount: pgk(40) });

    await expect(
      update(context, {
        objectName: 'payments',
        recordId: String(payment.id),
        values: { invoiceId: await postedInvoice(1) },
      }),
    ).rejects.toThrow(/stays on the invoice/);
  });

  const linesOf = async (creditNoteId: string) =>
    db
      .select({ id: creditNoteLine.id, quantity: creditNoteLine.quantity })
      .from(creditNoteLine)
      .where(
        and(
          eq(creditNoteLine.documentId, creditNoteId),
          isNull(creditNoteLine.deletedAt),
        ),
      )
      .orderBy(asc(creditNoteLine.quantity));

  const dropLine = (id: string) =>
    remove(context, { objectName: 'credit-note-lines', recordIds: [id] });

  it('takes back what a credit note says, and cancels what it all takes back', async () => {
    // 440.00 and 880.00 with GST.
    const invoiceId = await postedInvoice(1, 2);
    const first = await raiseCreditNote(context, invoiceId);
    const note = await getById(workspaceId, 'credit-notes', first.creditNoteId);

    // Raised with every line, for whoever was invoiced...
    expect(first.lines).toBe(2);
    expect(note?.customerId).toMatchObject({ id: customerId });
    expect(note?.total).toEqual(pgk(1320));

    // ...then trimmed to what is actually taken back: the single unit.
    const [kept, dropped] = await linesOf(first.creditNoteId);

    await dropLine(String(dropped?.id));
    await postCreditNote(context, first.creditNoteId);

    expect(await invoiceRow(invoiceId)).toMatchObject({
      status: 'posted',
      amountCredited: pgk(440),
      balanceDue: pgk(880),
    });

    // Posted, it is frozen the way a posted invoice is.
    await expect(
      update(context, {
        objectName: 'credit-note-lines',
        recordId: String(kept?.id),
        values: { quantity: 2 },
      }),
    ).rejects.toThrow(/can no longer be changed/);

    // Credited for the rest with no money paid, the invoice was taken back.
    const second = await raiseCreditNote(context, invoiceId);
    const [single] = await linesOf(second.creditNoteId);

    await dropLine(String(single?.id));
    await postCreditNote(context, second.creditNoteId);

    expect(await invoiceRow(invoiceId)).toMatchObject({
      status: 'canceled',
      balanceDue: pgk(0),
    });
  });

  it('refuses single and bulk deletion of posted credit notes and their lines', async () => {
    const invoiceId = await postedInvoice(1, 2);
    const posted = await raiseCreditNote(context, invoiceId);
    const postedLines = await linesOf(posted.creditNoteId);
    const [kept, dropped] = postedLines;

    await dropLine(String(dropped?.id));
    await postCreditNote(context, posted.creditNoteId);

    const keptId = String(kept?.id);

    const targets: [string, string][] = [
      ['credit-notes', posted.creditNoteId],
      ['credit-note-lines', keptId],
    ];

    for (const [objectName, recordId] of targets) {
      await expect(
        remove(context, { objectName, recordIds: [recordId] }),
      ).rejects.toThrow(/can no longer be changed/);
    }

    const draft = await raiseCreditNote(context, invoiceId);
    const draftLines = await linesOf(draft.creditNoteId);
    const draftLineId = String(draftLines[0]?.id);

    const batches: Array<{ objectName: string; recordIds: string[] }> = [
      {
        objectName: 'credit-notes',
        recordIds: [draft.creditNoteId, posted.creditNoteId],
      },
      {
        objectName: 'credit-note-lines',
        recordIds: [draftLineId, keptId],
      },
    ];

    for (const { objectName, recordIds } of batches) {
      await expect(remove(context, { objectName, recordIds })).rejects.toThrow(
        /can no longer be changed/,
      );

      for (const recordId of recordIds) {
        await expect(
          getById(workspaceId, objectName, recordId),
        ).resolves.toMatchObject({ id: recordId });
      }
    }

    // The same path still removes a draft once no posted row is in the batch.
    await expect(
      remove(context, {
        objectName: 'credit-notes',
        recordIds: [draft.creditNoteId],
      }),
    ).resolves.toEqual({ deletedCount: 1 });
  });

  it('will not take back more than is owed, or from a draft', async () => {
    const invoiceId = await postedInvoice(1);

    await pay(invoiceId, { amount: pgk(100) });

    const note = await raiseCreditNote(context, invoiceId);

    await expect(postCreditNote(context, note.creditNoteId)).rejects.toThrow(
      /takes back more than/,
    );
    await expect(
      raiseCreditNote(context, await draftInvoice(1)),
    ).rejects.toThrow(/only a posted invoice with a balance/);
  });
});
