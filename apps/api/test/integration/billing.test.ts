import { workspaceProfileUpdateSchema } from '@fleeterp/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { organization } from '#/db/schema/auth';
import { creditNote } from '#/db/schema/creditNote';
import { invoice as invoiceTable } from '#/db/schema/invoice';
import { quotation } from '#/db/schema/quotation';
import type { subscription } from '#/db/schema/subscription';
import { workspaceProfile } from '#/db/schema/workspaceProfile';
import { update } from '#/metadata/recordMutationService';
import { getById } from '#/metadata/recordService';
import { printRecord } from '#/modules/print/printService';
import { runReport } from '#/modules/report/registry';
import { isBillingConfigured } from '#/modules/sales/billingSnapshot';
import { convertQuotation } from '#/modules/sales/convertQuotation';
import { raiseCreditNote } from '#/modules/sales/creditNotes';
import { postInvoice } from '#/modules/sales/invoicePosting';
import { runSubscription } from '#/modules/sales/subscriptionRun';
import { updateDocumentSettings } from '#/modules/workspace/documentSettingsService';
import { updateProfile } from '#/modules/workspace/profileService';
import {
  makeCustomer,
  makeInvoice,
  makeLine,
  makeProduct,
  makeQuotation,
  makeSubscription,
} from '../helpers/fixtures';
import { pdfText } from '../helpers/pdfText';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const READ = [
  'invoices:read',
  'quotations:read',
  'credit-notes:read',
  'job-forms:read',
];
const PERMISSIONS = [
  ...READ,
  'sales.post',
  'sales.pay',
  'sales.convert',
  'sales.run',
];

const EUR = 'EUR';
const USD = 'USD';

const eur = (amount: number) => ({
  amountMicros: Math.round(amount * 1_000_000),
  currencyCode: EUR,
});
const usd = (amount: number) => ({
  amountMicros: Math.round(amount * 1_000_000),
  currencyCode: USD,
});

const profileInput = (overrides: Record<string, unknown> = {}) => ({
  name: 'Northline Mobility',
  address: null,
  address2: null,
  website: null,
  contactNo: null,
  gstNo: null,
  csEmail: null,
  currencyCode: EUR,
  locale: 'en-IE',
  timeZone: 'Europe/Dublin',
  taxName: 'VAT',
  taxRate: 23,
  isTaxInclusive: false,
  logoPath: null,
  ...overrides,
});

const organizationRow = (workspaceId: string) => ({
  id: workspaceId,
  name: 'Northline Mobility',
  slug: `billing-${workspaceId}`,
  createdAt: new Date(),
});

type PricedDocumentTable =
  | typeof invoiceTable
  | typeof quotation
  | typeof creditNote
  | typeof subscription;

const snapshotOf = async (table: PricedDocumentTable, id: string) => {
  const [row] = await db
    .select({
      currencyCode: table.currencyCode,
      taxName: table.taxName,
      taxRateBps: table.taxRateBps,
      isTaxInclusive: table.isTaxInclusive,
    })
    .from(table)
    .where(eq(table.id, id))
    .limit(1);

  return row;
};

describe('country-agnostic billing', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let customerId: string;
  let eurProductId: string;
  let inclusiveProductId: string;
  let usdProductId: string;

  const setProfile = (overrides: Record<string, unknown> = {}) =>
    updateProfile(
      workspaceId,
      context.userId,
      // The contract's transform (trim, uppercase) is not what this test is
      // about; the schema validation test below covers it.
      profileInput(overrides) as Parameters<typeof updateProfile>[2],
    );

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    await db.insert(organization).values(organizationRow(workspaceId));
    await db
      .update(organization)
      .set({ name: 'Northline Mobility' })
      .where(eq(organization.id, workspaceId));
    context = writeContextFor(workspaceId, PERMISSIONS);
    customerId = String(
      (
        await makeCustomer(context, {
          businessName: 'Hansen Logistics',
          paymentTerm: 30,
        })
      ).id,
    );
    eurProductId = String(
      (
        await makeProduct(context, {
          name: 'EUR TRACKER',
          alias: 'EUR-T',
          price: eur(100),
        })
      ).id,
    );
    inclusiveProductId = String(
      (
        await makeProduct(context, {
          name: 'EUR INCLUSIVE TRACKER',
          alias: 'EUR-I',
          price: eur(123),
        })
      ).id,
    );
    usdProductId = String(
      (
        await makeProduct(context, {
          name: 'USD TRACKER',
          alias: 'USD-T',
          price: usd(100),
        })
      ).id,
    );
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
    await db.delete(organization).where(eq(organization.id, workspaceId));
  });

  it('charges a euro company 23% VAT and prints its terms and bank', async () => {
    await setProfile();
    const invoice = await makeInvoice(context, { customerId });
    const invoiceId = String(invoice.id);

    await makeLine(context, 'invoice-lines', {
      documentId: invoiceId,
      productId: eurProductId,
      quantity: 1,
    });

    const row = await getById(workspaceId, 'invoices', invoiceId);
    const stamped = await snapshotOf(invoiceTable, invoiceId);

    expect(row?.subtotal).toEqual(eur(100));
    expect(row?.taxTotal).toEqual(eur(23));
    expect(row?.total).toEqual(eur(123));
    expect(stamped?.currencyCode).toBe(EUR);
    expect(stamped?.taxName).toBe('VAT');
    expect(stamped?.taxRateBps).toBe(2300);
    expect(stamped?.isTaxInclusive).toBe(false);

    await updateDocumentSettings(workspaceId, context.userId, {
      bankAccountName: 'Northline Mobility',
      bankAccountNumber: null,
      bankName: null,
      bankBranch: null,
      bankBsb: null,
      bankIban: 'IE29AIBK93115212345678',
      bankSwift: 'AIBKIE2D',
      documentTerms: null,
      quotationValidityDays: 30,
    });
    await postInvoice(context, invoiceId);
    const printed = await printRecord(context, 'invoices', invoiceId);
    const text = pdfText(printed.bytes);

    expect(text).toContain('VAT 23%');
    expect(text).toContain('Prices exclude tax');
    expect(text).toContain('Unit price (excl VAT)');
    expect(text).toContain('100.00');
    expect(text).toContain('23.00');
    expect(text).toContain('123.00');
    expect(text).toContain('IE29AIBK93115212345678');
    expect(text).toContain('AIBKIE2D');
  });

  it('bills a US company with no tax at 0%', async () => {
    await setProfile({
      currencyCode: USD,
      locale: 'en-US',
      timeZone: 'America/New_York',
      taxName: 'Sales tax',
      taxRate: 0,
      isTaxInclusive: false,
    });
    const invoice = await makeInvoice(context, { customerId });
    const invoiceId = String(invoice.id);

    await makeLine(context, 'invoice-lines', {
      documentId: invoiceId,
      productId: usdProductId,
      quantity: 1,
    });

    const row = await getById(workspaceId, 'invoices', invoiceId);
    const stamped = await snapshotOf(invoiceTable, invoiceId);

    expect(row?.subtotal).toEqual(usd(100));
    expect(row?.taxTotal).toEqual(usd(0));
    expect(row?.total).toEqual(usd(100));
    expect(stamped?.currencyCode).toBe(USD);
    expect(stamped?.taxName).toBe('Sales tax');
    expect(stamped?.taxRateBps).toBe(0);

    await postInvoice(context, invoiceId);

    const text = pdfText(
      (await printRecord(context, 'invoices', invoiceId)).bytes,
    );

    expect(text).toContain('Sales tax 0%');
    expect(text).toContain('$100.00');
    expect(text).toContain('Prices exclude tax');
  });

  it('treats prices as tax-inclusive when the company says so', async () => {
    await setProfile({ isTaxInclusive: true });
    const invoice = await makeInvoice(context, { customerId });
    const invoiceId = String(invoice.id);

    await makeLine(context, 'invoice-lines', {
      documentId: invoiceId,
      productId: inclusiveProductId,
      quantity: 1,
    });

    const row = await getById(workspaceId, 'invoices', invoiceId);
    const stamped = await snapshotOf(invoiceTable, invoiceId);

    // 123.00 gross contains 23.00 VAT, leaving 100.00 before tax.
    expect(row?.subtotal).toEqual(eur(100));
    expect(row?.taxTotal).toEqual(eur(23));
    expect(row?.total).toEqual(eur(123));
    expect(stamped?.isTaxInclusive).toBe(true);

    await postInvoice(context, invoiceId);

    const text = pdfText(
      (await printRecord(context, 'invoices', invoiceId)).bytes,
    );

    expect(text).toContain('Prices include tax');
    expect(text).toContain('VAT 23%');
  });

  it('keeps a document’s terms when the profile changes and copies them to derived documents', async () => {
    await setProfile();
    const quote = await makeQuotation(context, {
      customerId,
      description: 'SITE SURVEY',
    });
    await makeLine(context, 'quotation-lines', {
      documentId: quote.id,
      productId: eurProductId,
      quantity: 1,
    });
    const plan = await makeSubscription(context, { customerId });
    await makeLine(context, 'subscription-lines', {
      documentId: plan.id,
      productId: eurProductId,
      quantity: 1,
    });

    const before = await getById(workspaceId, 'quotations', String(quote.id));
    const beforeStamp = await snapshotOf(quotation, String(quote.id));

    expect(before?.total).toEqual(eur(123));
    expect(beforeStamp?.taxName).toBe('VAT');

    // The company moves to the United States and drops tax.
    await setProfile({
      currencyCode: USD,
      locale: 'en-US',
      timeZone: 'America/New_York',
      taxName: 'Sales tax',
      taxRate: 0,
    });

    const unchanged = await getById(
      workspaceId,
      'quotations',
      String(quote.id),
    );
    const unchangedStamp = await snapshotOf(quotation, String(quote.id));

    expect(unchanged?.total).toEqual(eur(123));
    expect(unchangedStamp?.currencyCode).toBe(EUR);
    expect(unchangedStamp?.taxName).toBe('VAT');
    expect(unchangedStamp?.taxRateBps).toBe(2300);

    await update(context, {
      objectName: 'quotations',
      recordId: String(quote.id),
      values: { status: 'approved' },
    });
    const converted = await convertQuotation(context, String(quote.id));
    const fromQuote = await getById(
      workspaceId,
      'invoices',
      converted.invoiceId,
    );
    const quoteStamp = await snapshotOf(invoiceTable, converted.invoiceId);

    expect(quoteStamp?.currencyCode).toBe(EUR);
    expect(quoteStamp?.taxName).toBe('VAT');
    expect(quoteStamp?.taxRateBps).toBe(2300);
    expect(fromQuote?.total).toEqual(eur(123));

    const run = await runSubscription(context, String(plan.id));
    const fromPlan = await getById(workspaceId, 'invoices', run.invoiceId);
    const planStamp = await snapshotOf(invoiceTable, run.invoiceId);

    expect(planStamp?.currencyCode).toBe(EUR);
    expect(planStamp?.taxName).toBe('VAT');
    expect(planStamp?.taxRateBps).toBe(2300);
    expect(fromPlan?.total).toEqual(eur(123));

    await postInvoice(context, converted.invoiceId);
    const credit = await raiseCreditNote(context, converted.invoiceId);
    const creditRow = await getById(
      workspaceId,
      'credit-notes',
      credit.creditNoteId,
    );
    const creditStamp = await snapshotOf(creditNote, credit.creditNoteId);

    expect(creditStamp?.currencyCode).toBe(EUR);
    expect(creditStamp?.taxName).toBe('VAT');
    expect(creditStamp?.taxRateBps).toBe(2300);
    expect(creditRow?.total).toEqual(eur(123));
  });

  it('refuses to mix currencies on one document', async () => {
    await setProfile();
    const invoice = await makeInvoice(context, { customerId });
    const invoiceId = String(invoice.id);

    await expect(
      makeLine(context, 'invoice-lines', {
        documentId: invoiceId,
        productId: eurProductId,
        quantity: 1,
        unitPrice: usd(100),
      }),
    ).rejects.toThrow(/This document is in EUR/);

    await expect(
      makeLine(context, 'invoice-lines', {
        documentId: invoiceId,
        productId: usdProductId,
        quantity: 1,
      }),
    ).rejects.toThrow(/This document is in EUR/);

    const line = await makeLine(context, 'invoice-lines', {
      documentId: invoiceId,
      productId: eurProductId,
      quantity: 1,
    });

    await expect(
      update(context, {
        objectName: 'invoice-lines',
        recordId: String(line.id),
        values: { unitPrice: usd(100) },
      }),
    ).rejects.toThrow(/This document is in EUR/);
  });

  it('keeps report rows in their own currency', async () => {
    const otherWorkspace = await createTestWorkspace();
    try {
      await db.insert(organization).values(organizationRow(otherWorkspace));
      const other = writeContextFor(otherWorkspace, PERMISSIONS);
      const otherCustomer = String(
        (await makeCustomer(other, { businessName: 'Hansen Logistics' })).id,
      );
      const euroProduct = String(
        (
          await makeProduct(other, {
            name: 'EUR TRACKER',
            alias: 'EUR-T',
            price: eur(100),
          })
        ).id,
      );
      const dollarProduct = String(
        (
          await makeProduct(other, {
            name: 'USD TRACKER',
            alias: 'USD-T',
            price: usd(100),
          })
        ).id,
      );

      await updateProfile(
        otherWorkspace,
        other.userId,
        profileInput() as Parameters<typeof updateProfile>[2],
      );
      const first = await makeInvoice(other, { customerId: otherCustomer });
      await makeLine(other, 'invoice-lines', {
        documentId: first.id,
        productId: euroProduct,
        quantity: 1,
      });
      await postInvoice(other, String(first.id));

      await updateProfile(
        otherWorkspace,
        other.userId,
        profileInput({
          currencyCode: USD,
          locale: 'en-US',
          timeZone: 'America/New_York',
          taxName: 'Sales tax',
          taxRate: 0,
        }) as Parameters<typeof updateProfile>[2],
      );
      const second = await makeInvoice(other, { customerId: otherCustomer });
      await makeLine(other, 'invoice-lines', {
        documentId: second.id,
        productId: dollarProduct,
        quantity: 1,
      });
      await postInvoice(other, String(second.id));

      const page = await runReport(other, {
        reportName: 'sales-by-month',
        limit: 50,
      });
      const totals = new Map(
        page.rows.map((row) => [
          row.currency,
          (row.total as { amountMicros: number; currencyCode: string })
            .amountMicros,
        ]),
      );

      expect(totals.get(EUR)).toBe(eur(123).amountMicros);
      expect(totals.get(USD)).toBe(usd(100).amountMicros);
      for (const row of page.rows) {
        expect((row.total as { currencyCode: string }).currencyCode).toBe(
          row.currency,
        );
      }

      const aging = await runReport(other, {
        reportName: 'receivables-aging',
        limit: 50,
      });
      const agingCurrencies = aging.rows.map((row) => row.currency);

      expect(agingCurrencies).toContain(EUR);
      expect(agingCurrencies).toContain(USD);
    } finally {
      await dropTestWorkspace(otherWorkspace);
      await db.delete(organization).where(eq(organization.id, otherWorkspace));
    }
  });

  it('refuses to raise a document before the company picks its currency and tax', async () => {
    const otherWorkspace = await createTestWorkspace();
    try {
      const other = writeContextFor(otherWorkspace, PERMISSIONS);
      await db
        .delete(workspaceProfile)
        .where(eq(workspaceProfile.workspaceId, otherWorkspace));
      const otherCustomer = String(
        (await makeCustomer(other, { businessName: 'Unconfigured Ltd' })).id,
      );
      await makeProduct(other, {
        name: 'TRACKER',
        alias: 'TRK',
        price: eur(100),
      });

      await expect(
        makeInvoice(other, { customerId: otherCustomer }),
      ).rejects.toThrow(/Choose the company currency and tax/);
    } finally {
      await dropTestWorkspace(otherWorkspace);
    }
  });

  it('validates the currency and tax the company chooses', () => {
    const valid = profileInput();

    expect(workspaceProfileUpdateSchema.parse(valid).currencyCode).toBe('EUR');
    expect(
      workspaceProfileUpdateSchema.parse({ ...valid, currencyCode: 'eur' })
        .currencyCode,
    ).toBe('EUR');

    expect(
      workspaceProfileUpdateSchema.safeParse({ ...valid, currencyCode: 'EU' })
        .success,
    ).toBe(false);
    expect(
      workspaceProfileUpdateSchema.safeParse({ ...valid, currencyCode: 'EURO' })
        .success,
    ).toBe(false);
    expect(
      workspaceProfileUpdateSchema.safeParse({ ...valid, taxRate: -1 }).success,
    ).toBe(false);
    expect(
      workspaceProfileUpdateSchema.safeParse({ ...valid, taxRate: 101 })
        .success,
    ).toBe(false);
    expect(
      workspaceProfileUpdateSchema.safeParse({ ...valid, taxRate: 0 }).success,
    ).toBe(true);
    expect(
      workspaceProfileUpdateSchema.safeParse({ ...valid, taxName: '' }).success,
    ).toBe(false);
    expect(
      workspaceProfileUpdateSchema.safeParse({
        ...valid,
        timeZone: 'Mars/Olympus',
      }).success,
    ).toBe(false);
    expect(
      workspaceProfileUpdateSchema.safeParse({ ...valid, isTaxInclusive: 'no' })
        .success,
    ).toBe(false);

    // A zero-tax country is configured; only a missing currency or tax name
    // stops a workspace from raising documents.
    expect(
      isBillingConfigured({ currencyCode: 'USD', taxName: 'Sales tax' }),
    ).toBe(true);
    expect(
      isBillingConfigured({ currencyCode: '', taxName: 'Sales tax' }),
    ).toBe(false);
    expect(isBillingConfigured({ currencyCode: 'USD', taxName: '  ' })).toBe(
      false,
    );
  });
});
