import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { db } from '#/db/client';
import { invoice } from '#/db/schema/invoice';
import { payment } from '#/db/schema/payment';
import { create, remove, update } from '#/metadata/recordMutationService';
import { getById } from '#/metadata/recordService';
import { periodBilledOn } from '#/modules/sales/billingPeriod';
import { convertQuotation } from '#/modules/sales/convertQuotation';
import { postCreditNote } from '#/modules/sales/creditNotePosting';
import { raiseCreditNote } from '#/modules/sales/creditNotes';
import {
  cancelInvoice,
  payInvoice,
  postInvoice,
} from '#/modules/sales/invoicePosting';
import { advance } from '#/modules/sales/schedule';
import { runSubscription } from '#/modules/sales/subscriptionRun';
import {
  makeContract,
  makeCustomer,
  makeInvoice,
  makeLine,
  makeProduct,
  makeQuotation,
  makeSubscription,
  priceLevelId,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const PGK = 'PGK';

/** A relation reads back as the row it points at, not as a bare id. */
const relationId = (value: unknown): string | undefined =>
  (value as { id?: string } | null)?.id;

const level3 = 360_000_000;

describe('the sales documents', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let productId: string;
  let level3Id: string;
  let customerId: string;
  /** Same price level as `customerId`, plus a contract at 300.00. */
  let contractCustomerId: string;
  let contractId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);

    const product = await makeProduct(context);
    productId = String(product.id);
    level3Id = await priceLevelId(workspaceId, 'Level 3');

    await create(context, {
      objectName: 'product-prices',
      values: {
        productId,
        priceLevelId: level3Id,
        price: { amountMicros: level3, currencyCode: PGK },
      },
    });

    const customer = await makeCustomer(context, {
      businessName: 'Pricing Test Ltd',
      priceLevelId: level3Id,
      paymentTerm: 30,
    });
    customerId = String(customer.id);

    const contracted = await makeCustomer(context, {
      businessName: 'Contract Rate Ltd',
      priceLevelId: level3Id,
      paymentTerm: 30,
    });
    contractCustomerId = String(contracted.id);

    const contract = await makeContract(context, {
      customerId: contractCustomerId,
    });
    contractId = String(contract.id);

    await makeLine(context, 'contract-lines', {
      documentId: contract.id,
      productId,
      unitPrice: { amountMicros: 300_000_000, currencyCode: PGK },
    });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const quotationWithLine = async (values: Record<string, unknown> = {}) => {
    const quote = await makeQuotation(context, {
      customerId,
      description: 'NEW INSTALLATION',
      ...values,
    });

    await makeLine(context, 'quotation-lines', {
      documentId: quote.id,
      productId,
      quantity: 2,
    });

    return getById(workspaceId, 'quotations', String(quote.id));
  };

  describe('pricing a line', () => {
    it("falls back to the customer's price level", async () => {
      // The workspace has a contract on this product, but not for this
      // customer: a contract rate is one customer's, never the catalogue's.
      const quote = await quotationWithLine();

      expect(quote?.subtotal).toEqual({
        amountMicros: level3 * 2,
        currencyCode: PGK,
      });
    });

    it('reprices a line moved to another level', async () => {
      const quote = await makeQuotation(context, { customerId });
      const line = await makeLine(context, 'quotation-lines', {
        documentId: quote.id,
        productId,
        quantity: 1,
      });

      const moved = await update(context, {
        objectName: 'quotation-lines',
        recordId: String(line.id),
        values: { priceLevelId: await priceLevelId(workspaceId, 'Retail') },
      });

      expect(moved.unitPrice).toEqual({
        amountMicros: 400_000_000,
        currencyCode: PGK,
      });
    });

    it("refuses a level price for the default level, whose price is the product's", async () => {
      await expect(
        create(context, {
          objectName: 'product-prices',
          values: {
            productId,
            priceLevelId: await priceLevelId(workspaceId, 'Retail'),
            price: { amountMicros: 1, currencyCode: PGK },
          },
        }),
      ).rejects.toThrow(/default level/);
    });

    it('lets an active contract override the price level', async () => {
      const quote = await quotationWithLine({ customerId: contractCustomerId });

      expect(quote?.subtotal).toEqual({
        amountMicros: 600_000_000,
        currencyCode: PGK,
      });
    });

    it("takes the product's price and unit for what a create form left empty", async () => {
      const quote = await makeQuotation(context, { customerId });

      // What the generic create form sends for fields nobody filled in.
      const line = await makeLine(context, 'quotation-lines', {
        documentId: quote.id,
        productId,
        quantity: 1,
        description: null,
        unitPrice: null,
        uom: null,
      });

      expect(line.unitPrice).toEqual({
        amountMicros: level3,
        currencyCode: PGK,
      });
      expect(line.uom).toBe('unit');
    });

    it('refuses a line nothing can price', async () => {
      const unpriced = await makeProduct(context, {
        name: 'UNPRICED PART',
        alias: 'UNP',
        price: null,
      });
      const quote = await makeQuotation(context, { customerId });

      await expect(
        makeLine(context, 'quotation-lines', {
          documentId: quote.id,
          productId: unpriced.id,
          quantity: 1,
        }),
      ).rejects.toThrow(/no price/);
    });

    it('keeps a price the operator typed', async () => {
      const quote = await makeQuotation(context, { customerId });

      const line = await makeLine(context, 'quotation-lines', {
        documentId: quote.id,
        productId,
        quantity: 1,
        unitPrice: { amountMicros: 1_000_000, currencyCode: PGK },
      });

      expect(line.unitPrice).toEqual({
        amountMicros: 1_000_000,
        currencyCode: PGK,
      });
    });
  });

  describe('totals', () => {
    it('follow the lines through create, update and delete', async () => {
      const quote = await makeQuotation(context, {
        customerId: contractCustomerId,
      });
      const totalsOf = async () =>
        getById(workspaceId, 'quotations', String(quote.id));

      const line = await makeLine(context, 'quotation-lines', {
        documentId: quote.id,
        productId,
        quantity: 1,
      });

      const afterCreate = await totalsOf();

      // 300.00 at the contract rate, plus 10% GST.
      expect(afterCreate?.subtotal).toEqual({
        amountMicros: 300_000_000,
        currencyCode: PGK,
      });
      expect(afterCreate?.taxTotal).toEqual({
        amountMicros: 30_000_000,
        currencyCode: PGK,
      });
      expect(afterCreate?.total).toEqual({
        amountMicros: 330_000_000,
        currencyCode: PGK,
      });

      await update(context, {
        objectName: 'quotation-lines',
        recordId: String(line.id),
        values: { quantity: 3 },
      });

      expect((await totalsOf())?.total).toEqual({
        amountMicros: 990_000_000,
        currencyCode: PGK,
      });

      await remove(context, {
        objectName: 'quotation-lines',
        recordIds: [String(line.id)],
      });

      expect((await totalsOf())?.total).toEqual({
        amountMicros: 0,
        currencyCode: PGK,
      });
    });

    it('leaves a non-taxable line out of the GST', async () => {
      const exempt = await makeProduct(context, {
        name: 'GOVERNMENT LEVY',
        alias: 'LEVY',
        taxable: false,
        price: { amountMicros: 100_000_000, currencyCode: PGK },
      });
      const quote = await makeQuotation(context, { customerId });

      await makeLine(context, 'quotation-lines', {
        documentId: quote.id,
        productId: exempt.id,
        quantity: 1,
      });

      const reread = await getById(workspaceId, 'quotations', String(quote.id));

      expect(reread?.subtotal).toEqual({
        amountMicros: 100_000_000,
        currencyCode: PGK,
      });
      expect(reread?.taxTotal).toEqual({ amountMicros: 0, currencyCode: PGK });
    });
  });

  describe('the billing period', () => {
    it('reads what was typed as a whole period', async () => {
      const invoice = await makeInvoice(context, {
        customerId,
        billingPeriodFrom: '2026-10',
      });

      // A start on its own is that one month.
      expect(invoice.billingPeriodTo).toBe('2026-10');

      const edit = (values: Record<string, unknown>) =>
        update(context, {
          objectName: 'invoices',
          recordId: String(invoice.id),
          values,
        });

      await expect(edit({ billingPeriodTo: '2026-09' })).rejects.toThrow(
        /cannot end before it starts/,
      );
      await expect(edit({ billingPeriodFrom: null })).rejects.toThrow(
        /needs the month it starts in/,
      );
      await expect(edit({ billingPeriodFrom: '2026-1' })).rejects.toThrow(
        /not a valid month/,
      );
    });
  });

  describe('converting a quotation', () => {
    it('copies the lines, the totals and the period, then moves and freezes the quote', async () => {
      const quote = await quotationWithLine({
        billingPeriodFrom: '2026-10',
        billingPeriodTo: '2026-12',
      });

      await update(context, {
        objectName: 'quotations',
        recordId: String(quote?.id),
        values: { status: 'approved' },
      });

      const result = await convertQuotation(context, String(quote?.id));

      expect(result.lines).toBe(1);
      expect(result.recordNumber).toMatch(/^TP-INV\d{6}$/);

      const invoice = await getById(workspaceId, 'invoices', result.invoiceId);

      expect(invoice?.status).toBe('unposted');
      expect(invoice?.total).toEqual(quote?.total);
      expect(relationId(invoice?.quotationId)).toBe(String(quote?.id));
      expect([invoice?.billingPeriodFrom, invoice?.billingPeriodTo]).toEqual([
        '2026-10',
        '2026-12',
      ]);

      // Due after the customer's 30-day term, counted from today.
      const invoiceDate = new Date(String(invoice?.invoiceDate));
      const dueDate = new Date(String(invoice?.dueDate));

      expect(
        Math.round(
          (dueDate.getTime() - invoiceDate.getTime()) / (24 * 60 * 60 * 1000),
        ),
      ).toBe(30);

      const moved = await getById(workspaceId, 'quotations', String(quote?.id));

      expect(moved?.status).toBe('invoiced');

      await expect(
        convertQuotation(context, String(quote?.id)),
      ).rejects.toThrow(/already been invoiced/);

      // The invoice copied the quote's numbers, so the quote cannot change
      // under it: not by a new line, and not by moving its status back.
      await expect(
        makeLine(context, 'quotation-lines', {
          documentId: quote?.id,
          productId,
          quantity: 1,
        }),
      ).rejects.toThrow(/is invoiced and can no longer be changed/);
      await expect(
        update(context, {
          objectName: 'quotations',
          recordId: String(quote?.id),
          values: { status: 'approved' },
        }),
      ).rejects.toThrow(/is invoiced and can no longer be changed/);
    });

    it('lets only one of two conversions raise an invoice', async () => {
      const quote = await quotationWithLine({ status: 'approved' });
      const quotationId = String(quote?.id);

      const attempts = await Promise.allSettled([
        convertQuotation(context, quotationId),
        convertQuotation(context, quotationId),
      ]);

      expect(
        attempts.filter(({ status }) => status === 'fulfilled'),
      ).toHaveLength(1);
      const invoices = await db
        .select({ id: invoice.id })
        .from(invoice)
        .where(
          and(
            eq(invoice.workspaceId, workspaceId),
            eq(invoice.quotationId, quotationId),
            isNull(invoice.deletedAt),
          ),
        );
      expect(invoices).toHaveLength(1);
    });

    it('refuses a quotation that was never approved', async () => {
      const quote = await quotationWithLine();

      await expect(
        convertQuotation(context, String(quote?.id)),
      ).rejects.toThrow(/approved/);
    });
  });

  describe('posting and paying', () => {
    const invoiceWithLine = async () => {
      const invoice = await makeInvoice(context, { customerId });

      await makeLine(context, 'invoice-lines', {
        documentId: invoice.id,
        productId,
        quantity: 1,
      });

      return String(invoice.id);
    };

    it('walks unposted → posted → paid and stamps each one', async () => {
      const invoiceId = await invoiceWithLine();

      expect((await postInvoice(context, invoiceId)).status).toBe('posted');

      const posted = await getById(workspaceId, 'invoices', invoiceId);

      expect(posted?.postedAt).not.toBeNull();
      expect(posted?.paidAt).toBeNull();

      expect((await payInvoice(context, invoiceId)).status).toBe('paid');

      const paid = await getById(workspaceId, 'invoices', invoiceId);

      expect(paid?.paidAt).not.toBeNull();
    });

    it('will not post an invoice with no lines', async () => {
      const invoice = await makeInvoice(context, { customerId });

      await expect(postInvoice(context, String(invoice.id))).rejects.toThrow(
        /no lines/,
      );
    });

    it('will not pay an invoice that was never posted', async () => {
      const invoiceId = await invoiceWithLine();

      await expect(payInvoice(context, invoiceId)).rejects.toThrow(
        /only a posted invoice takes a payment/,
      );
    });

    it('freezes a posted invoice and its lines', async () => {
      const invoiceId = await invoiceWithLine();

      await postInvoice(context, invoiceId);

      await expect(
        update(context, {
          objectName: 'invoices',
          recordId: invoiceId,
          values: { poNumber: 'PO-0001' },
        }),
      ).rejects.toThrow(/can no longer be changed/);

      await expect(
        create(context, {
          objectName: 'invoice-lines',
          values: { documentId: invoiceId, productId, quantity: 1 },
        }),
      ).rejects.toThrow(/can no longer be changed/);
    });

    it.each(['posted', 'paid', 'canceled'] as const)(
      'does not delete a %s invoice or its lines',
      async (status) => {
        const invoice = await makeInvoice(context, { customerId });
        const invoiceId = String(invoice.id);
        const line = await makeLine(context, 'invoice-lines', {
          documentId: invoiceId,
          productId,
          quantity: 1,
        });
        const lineId = String(line.id);

        if (status === 'canceled') {
          await cancelInvoice(context, invoiceId);
        } else {
          await postInvoice(context, invoiceId);
          if (status === 'paid') await payInvoice(context, invoiceId);
        }

        const targets: [string, string][] = [
          ['invoices', invoiceId],
          ['invoice-lines', lineId],
        ];

        for (const [objectName, recordId] of targets) {
          await expect(
            remove(context, { objectName, recordIds: [recordId] }),
          ).rejects.toThrow(/can no longer be changed/);
          await expect(
            getById(workspaceId, objectName, recordId),
          ).resolves.toMatchObject({ id: recordId });
        }
      },
    );

    it('rejects a whole bulk delete when any invoice or line is posted', async () => {
      const draft = await makeInvoice(context, { customerId });
      const posted = await makeInvoice(context, { customerId });
      const draftLine = await makeLine(context, 'invoice-lines', {
        documentId: draft.id,
        productId,
        quantity: 1,
      });
      const postedLine = await makeLine(context, 'invoice-lines', {
        documentId: posted.id,
        productId,
        quantity: 1,
      });
      await postInvoice(context, String(posted.id));

      const batches: Array<{ objectName: string; recordIds: string[] }> = [
        {
          objectName: 'invoices',
          recordIds: [String(draft.id), String(posted.id)],
        },
        {
          objectName: 'invoice-lines',
          recordIds: [String(draftLine.id), String(postedLine.id)],
        },
      ];

      for (const { objectName, recordIds } of batches) {
        await expect(
          remove(context, { objectName, recordIds }),
        ).rejects.toThrow(/can no longer be changed/);

        for (const recordId of recordIds) {
          await expect(
            getById(workspaceId, objectName, recordId),
          ).resolves.toMatchObject({ id: recordId });
        }
      }
    });

    it('deletes a draft invoice and its lines', async () => {
      const invoice = await makeInvoice(context, { customerId });
      const line = await makeLine(context, 'invoice-lines', {
        documentId: invoice.id,
        productId,
        quantity: 1,
      });

      await expect(
        remove(context, {
          objectName: 'invoice-lines',
          recordIds: [String(line.id)],
        }),
      ).resolves.toEqual({ deletedCount: 1 });
      await expect(
        remove(context, {
          objectName: 'invoices',
          recordIds: [String(invoice.id)],
        }),
      ).resolves.toEqual({ deletedCount: 1 });
    });

    it('records only one payment when two mark-paid requests race', async () => {
      const invoiceId = await invoiceWithLine();
      await postInvoice(context, invoiceId);

      const attempts = await Promise.allSettled([
        payInvoice(context, invoiceId),
        payInvoice(context, invoiceId),
      ]);

      expect(
        attempts.filter(({ status }) => status === 'fulfilled'),
      ).toHaveLength(1);
      const payments = await db
        .select({ id: payment.id })
        .from(payment)
        .where(
          and(
            eq(payment.workspaceId, workspaceId),
            eq(payment.invoiceId, invoiceId),
            isNull(payment.deletedAt),
          ),
        );
      expect(payments).toHaveLength(1);
    });

    it('settles correctly when payment and credit posting race', async () => {
      const invoiceId = await invoiceWithLine();
      await postInvoice(context, invoiceId);
      const note = await raiseCreditNote(context, invoiceId);

      const attempts = await Promise.allSettled([
        payInvoice(context, invoiceId),
        postCreditNote(context, note.creditNoteId),
      ]);

      expect(
        attempts.filter(({ status }) => status === 'fulfilled'),
      ).toHaveLength(1);
      expect(await getById(workspaceId, 'invoices', invoiceId)).toMatchObject({
        balanceDue: { amountMicros: 0, currencyCode: PGK },
      });
    });

    it('does not both post and cancel the same draft', async () => {
      const invoiceId = await invoiceWithLine();

      const attempts = await Promise.allSettled([
        postInvoice(context, invoiceId),
        cancelInvoice(context, invoiceId),
      ]);

      expect(
        attempts.filter(({ status }) => status === 'fulfilled'),
      ).toHaveLength(1);
    });

    it('cancels a draft but not a posted invoice', async () => {
      const draft = await invoiceWithLine();

      expect((await cancelInvoice(context, draft)).status).toBe('canceled');

      const posted = await invoiceWithLine();

      await postInvoice(context, posted);

      await expect(cancelInvoice(context, posted)).rejects.toThrow(/is posted/);
    });
  });

  describe('the subscription run', () => {
    const subscriptionWithLine = async (
      values: Record<string, unknown> = {},
    ) => {
      const plan = await makeSubscription(context, { customerId, ...values });

      await makeLine(context, 'subscription-lines', {
        documentId: plan.id,
        productId,
        quantity: 1,
      });

      return plan;
    };

    it("is sold under the customer's contract in force", async () => {
      const contracted = await makeSubscription(context, {
        customerId: contractCustomerId,
      });
      const uncontracted = await makeSubscription(context, { customerId });

      expect(relationId(contracted.contractId)).toBe(contractId);
      expect(uncontracted.contractId).toBeNull();
    });

    it('raises one unposted invoice and moves the next run date', async () => {
      const dueOn = '2026-03-15';
      const plan = await subscriptionWithLine({
        customerId: contractCustomerId,
        nextRunAt: dueOn,
      });

      const result = await runSubscription(context, String(plan.id));

      expect(result.lines).toBe(1);

      const invoice = await getById(workspaceId, 'invoices', result.invoiceId);

      expect(invoice?.status).toBe('unposted');
      expect(relationId(invoice?.subscriptionId)).toBe(String(plan.id));
      // Priced through the contract, like every other document for this
      // customer: 300.00 plus GST.
      expect(invoice?.total).toEqual({
        amountMicros: 330_000_000,
        currencyCode: PGK,
      });
      // Billed in advance, for the month the run was due in.
      expect([invoice?.billingPeriodFrom, invoice?.billingPeriodTo]).toEqual([
        '2026-03',
        '2026-03',
      ]);

      const moved = await getById(
        workspaceId,
        'subscriptions',
        String(plan.id),
      );

      expect(moved?.lastRunAt).not.toBeNull();
      // Read back the way a screen reads it: same day, one month on.
      expect(moved?.nextRunAt).toBe('2026-04-15');
      expect(moved?.billingPeriodFrom).toBe('2026-04');
    });

    it('bills the months its next run and interval cover', async () => {
      const plan = await makeSubscription(context, {
        customerId,
        nextRunAt: '2026-10-05',
        interval: 'quarterly',
      });

      expect([plan.billingPeriodFrom, plan.billingPeriodTo]).toEqual([
        '2026-10',
        '2026-12',
      ]);

      const moved = await update(context, {
        objectName: 'subscriptions',
        recordId: String(plan.id),
        values: { interval: 'monthly' },
      });

      expect(moved.billingPeriodTo).toBe('2026-10');
    });

    it('brings a plan on the 31st back to the 31st after February', async () => {
      const plan = await subscriptionWithLine({ nextRunAt: '2026-01-31' });
      const planId = String(plan.id);
      const nextRun = async () =>
        (await getById(workspaceId, 'subscriptions', planId))?.nextRunAt;

      await runSubscription(context, planId);
      expect(await nextRun()).toBe('2026-02-28');

      await runSubscription(context, planId);
      expect(await nextRun()).toBe('2026-03-31');

      // Moving the date by hand moves the day the plan bills on.
      await update(context, {
        objectName: 'subscriptions',
        recordId: planId,
        values: { nextRunAt: '2026-06-10' },
      });
      await runSubscription(context, planId);
      expect(await nextRun()).toBe('2026-07-10');
    });

    it('bills one date once when two subscription runs race', async () => {
      const plan = await subscriptionWithLine({ nextRunAt: '2026-03-15' });
      const subscriptionId = String(plan.id);
      const runDate = new Date('2026-04-20T10:00:00.000Z');

      const attempts = await Promise.allSettled([
        runSubscription(context, subscriptionId, runDate),
        runSubscription(context, subscriptionId, runDate),
      ]);

      expect(
        attempts.filter(({ status }) => status === 'fulfilled'),
      ).toHaveLength(1);
      const invoices = await db
        .select({ id: invoice.id })
        .from(invoice)
        .where(
          and(
            eq(invoice.workspaceId, workspaceId),
            eq(invoice.subscriptionId, subscriptionId),
            eq(invoice.invoiceDate, runDate),
            isNull(invoice.deletedAt),
          ),
        );
      expect(invoices).toHaveLength(1);
    });

    it('allows shorter intervals to bill twice in one month', async () => {
      const plan = await subscriptionWithLine({
        interval: 'daily',
        nextRunAt: '2026-03-15',
      });
      const subscriptionId = String(plan.id);

      await runSubscription(
        context,
        subscriptionId,
        new Date('2026-03-15T10:00:00.000Z'),
      );
      await runSubscription(
        context,
        subscriptionId,
        new Date('2026-03-16T10:00:00.000Z'),
      );

      const invoices = await db
        .select({ id: invoice.id })
        .from(invoice)
        .where(
          and(
            eq(invoice.workspaceId, workspaceId),
            eq(invoice.subscriptionId, subscriptionId),
            isNull(invoice.deletedAt),
          ),
        );
      expect(invoices).toHaveLength(2);
    });

    it('does not bill a nonactive subscription', async () => {
      const plan = await subscriptionWithLine({ status: 'nonactive' });

      await expect(runSubscription(context, String(plan.id))).rejects.toThrow(
        /does not bill/,
      );
    });

    // A DATE is midnight UTC — the way `new Date('2026-03-15')` parses it.
    const on = (year: number, month: number, day: number) =>
      new Date(Date.UTC(year, month - 1, day));

    it('keeps a plan on its day, and ends a short month on its last', () => {
      expect(advance(on(2026, 1, 15), 'monthly')).toEqual(on(2026, 2, 15));
      // Overflowing to 3 March would skip February's invoice altogether.
      expect(advance(on(2026, 1, 31), 'monthly')).toEqual(on(2026, 2, 28));
      // The plan's own day takes it back to the 31st once a month has one.
      expect(advance(on(2026, 2, 28), 'monthly', 31)).toEqual(on(2026, 3, 31));
      expect(advance(on(2028, 2, 29), 'annually')).toEqual(on(2029, 2, 28));
      expect(advance(on(2026, 3, 25), 'weekly')).toEqual(on(2026, 4, 1));
    });

    it('spans the interval in months, across a year end', () => {
      expect(periodBilledOn(on(2026, 11, 20), 'annually')).toEqual({
        billingPeriodFrom: '2026-11',
        billingPeriodTo: '2027-10',
      });
      // A plan that bills more often than monthly bills within its month.
      expect(periodBilledOn(on(2026, 11, 20), 'weekly')).toEqual({
        billingPeriodFrom: '2026-11',
        billingPeriodTo: '2026-11',
      });
    });

    it("counts in the date's calendar, not the server's clock", () => {
      // East of UTC with a clock change: counted in local time, 15 March
      // plus a month lands at 23:00 UTC on 14 April.
      vi.stubEnv('TZ', 'Europe/Warsaw');

      try {
        expect(advance(on(2026, 3, 15), 'monthly')).toEqual(on(2026, 4, 15));
      } finally {
        vi.unstubAllEnvs();
      }
    });
  });
});
