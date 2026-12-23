import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { db } from '#/db/client';
import { organization } from '#/db/schema/auth';
import { create } from '#/metadata/recordMutationService';
import { emailDocument, printRecord } from '#/modules/print/printService';
import { postInvoice } from '#/modules/sales/invoicePosting';
import { updateDocumentSettings } from '#/modules/workspace/documentSettingsService';
import { upsertEmailAccount } from '#/modules/workspace/profileService';
import {
  makeAsset,
  makeAssetName,
  makeCustomer,
  makeInvoice,
  makeJobForm,
  makeLine,
  makeProduct,
  makeQuotation,
  makeSimCard,
} from '../helpers/fixtures';
import { pdfText } from '../helpers/pdfText';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const add = vi.fn();

vi.mock('#/jobs/queues', () => ({ mailQueue: { add } }));

const READ = ['quotations:read', 'invoices:read', 'job-forms:read'];

describe('printed documents', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let customerId: string;
  let productId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    // The letterhead is the workspace's name, which Better Auth's table owns.
    await db.insert(organization).values({
      id: workspaceId,
      name: 'Acme Tracking Ltd',
      slug: `print-${workspaceId}`,
    });
    context = writeContextFor(workspaceId, [
      ...READ,
      'sales.post',
      'sales.pay',
      'sales.sendEmail',
      'jobForm.print',
    ]);
    customerId = String(
      (
        await makeCustomer(context, {
          businessName: 'Morobe Freight',
          firstName: 'Esther',
          lastName: 'Nanau',
          email: 'accounts@morobe.example',
        })
      ).id,
    );
    productId = String((await makeProduct(context)).id);
    await upsertEmailAccount(workspaceId, context.userId, {
      type: 'invoice',
      email: 'accounts@acme-tracking.example',
      replyTo: null,
      username: null,
      host: 'smtp.example',
      port: 587,
      encryption: 'tls',
    });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
    await db.delete(organization).where(eq(organization.id, workspaceId));
  });

  /** A posted invoice for two units at 400.00 (880.00 with GST), 100.00 paid. */
  const partPaidInvoice = async (billedTo = customerId) => {
    const invoice = await makeInvoice(context, {
      customerId: billedTo,
      poNumber: 'PO-77',
    });
    const invoiceId = String(invoice.id);

    await makeLine(context, 'invoice-lines', {
      documentId: invoiceId,
      productId,
      quantity: 2,
    });
    await postInvoice(context, invoiceId);
    await create(context, {
      objectName: 'payments',
      values: {
        invoiceId,
        amount: { amountMicros: 100_000_000, currencyCode: 'PGK' },
      },
    });

    return { invoiceId, recordNumber: String(invoice.recordNumber) };
  };

  it('prints a posted invoice the way the legacy tax invoice reads', async () => {
    const { invoiceId, recordNumber } = await partPaidInvoice();
    const document = await printRecord(context, 'invoices', invoiceId);
    const text = pdfText(document.bytes);

    expect(document.filename).toBe(`invoice-${recordNumber}.pdf`);
    expect(document.bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(text).toContain('TAX INVOICE');
    expect(text).toContain(recordNumber);
    expect(text).toContain('POSTED');
    expect(text).toContain('Attn: Esther Nanau');
    expect(text).toContain('PO-77');
    // A line shows GST per unit: 400.00 + 40.00 = 440.00, two of them 880.00.
    expect(text).toContain('TB920');
    expect(text).toContain('K 400.00K 40.00K 440.00K 880.00');
    expect(text).toContain('Balance dueK 780.00');
  });

  it('prints the quotation validity and the bank from the document settings', async () => {
    await updateDocumentSettings(workspaceId, context.userId, {
      bankAccountName: 'Acme Tracking Ltd',
      bankAccountNumber: '1000123456',
      bankName: null,
      bankBranch: null,
      bankBsb: null,
      documentTerms: 'A 50% deposit is due on order.',
      quotationValidityDays: 30,
    });
    const quote = await makeQuotation(context, { customerId });
    const text = pdfText(
      (await printRecord(context, 'quotations', String(quote.id))).bytes,
    );

    expect(text).toContain('QUOTATION');
    expect(text).toContain('30 days');
    expect(text).toContain('1000123456');
    expect(text).toContain('A 50% deposit is due on order.');
  });

  it('refuses a print to someone who may not read the record', async () => {
    const { invoiceId } = await partPaidInvoice();
    const reader = writeContextFor(workspaceId, ['quotations:read']);

    await expect(printRecord(reader, 'invoices', invoiceId)).rejects.toThrow(
      /may not read invoices/,
    );
  });

  it('asks for jobForm.print on top of reading a job form', async () => {
    const jobForm = await makeJobForm(context, {
      customerId,
      makeModel: 'Toyota Hilux',
    });
    const reader = writeContextFor(workspaceId, READ);

    await expect(
      printRecord(reader, 'job-forms', String(jobForm.id)),
    ).rejects.toThrow(/may not print job-forms/);

    const text = pdfText(
      (await printRecord(context, 'job-forms', String(jobForm.id))).bytes,
    );

    expect(text).toContain('JOB FORM');
    expect(text).toContain('Toyota Hilux');
    expect(text).toContain('Client signature');
  });

  it('prints every installation device and its identity details', async () => {
    const form = await makeJobForm(context, {
      customerId,
      vehicleNo: 'MULTI 82',
    });
    const assetNameId = String((await makeAssetName(context)).id);
    const firstAssetId = String(
      (
        await makeAsset(context, {
          assetNameId,
          status: 'idle',
          serialNumber: 'MULTI-PRINT-1',
          imei: '123456789012345',
        })
      ).id,
    );
    const secondAssetId = String(
      (
        await makeAsset(context, {
          assetNameId,
          status: 'idle',
          serialNumber: 'MULTI-PRINT-2',
          imei: '543210987654321',
        })
      ).id,
    );
    const sim = await makeSimCard(context, {
      serialNumber: 'SIM-MULTI-PRINT-2',
      iccid: '55555555555',
    });
    await create(context, {
      objectName: 'job-form-devices',
      values: {
        jobFormId: String(form.id),
        deviceAction: 'install',
        newAssetId: firstAssetId,
        vehiclePosition: 'Dashboard behind radio',
      },
    });
    await create(context, {
      objectName: 'job-form-devices',
      values: {
        jobFormId: String(form.id),
        deviceAction: 'replace',
        oldAssetId: firstAssetId,
        newAssetId: secondAssetId,
        simCardId: sim.id,
        vehiclePosition: 'Under passenger seat',
      },
    });
    const text = pdfText(
      (await printRecord(context, 'job-forms', String(form.id))).bytes,
    );
    expect(text).toContain('Installed devices (2)');
    expect(text).toContain('MULTI-PRINT-1');
    expect(text).toContain('123456789012345');
    expect(text).toContain('Dashboard behind radio');
    expect(text).toContain('MULTI-PRINT-2');
    expect(text).toContain('543210987654321');
    expect(text).toContain('55555555555');
    expect(text).toContain('Under passenger seat');
    expect(text).toContain('TP-A000001 -> TP-A000002');
  });

  it('has no printed form of an object that is not a document', async () => {
    await expect(printRecord(context, 'customers', customerId)).rejects.toThrow(
      /no printed form/,
    );
  });

  it('queues the invoice to the customer with its PDF to attach', async () => {
    const { invoiceId, recordNumber } = await partPaidInvoice();

    add.mockClear();

    const result = await emailDocument(context, {
      objectName: 'invoices',
      recordId: invoiceId,
      to: null,
    });

    expect(result).toEqual({ to: 'accounts@morobe.example', recordNumber });
    expect(add).toHaveBeenCalledWith(
      `invoices:${invoiceId}`,
      expect.objectContaining({
        accountType: 'invoice',
        to: 'accounts@morobe.example',
        subject: expect.stringContaining(recordNumber),
        attachment: { kind: 'document' },
      }),
    );
  });

  it('refuses to e-mail when nobody gives an address', async () => {
    const unreachable = await makeCustomer(context, { email: null });
    const { invoiceId } = await partPaidInvoice(String(unreachable.id));

    await expect(
      emailDocument(context, {
        objectName: 'invoices',
        recordId: invoiceId,
        to: null,
      }),
    ).rejects.toThrow(/no e-mail address/);
  });

  it('refuses to queue a document with no account to send it from', async () => {
    const quotation = await makeQuotation(context, { customerId });

    await expect(
      emailDocument(context, {
        objectName: 'quotations',
        recordId: String(quotation.id),
        to: 'someone@example.com',
      }),
    ).rejects.toThrow(/"Quotation" e-mail account is not set up/);
  });

  it('refuses to e-mail without sales.sendEmail', async () => {
    const { invoiceId } = await partPaidInvoice();

    await expect(
      emailDocument(writeContextFor(workspaceId, READ), {
        objectName: 'invoices',
        recordId: invoiceId,
        to: 'someone@example.com',
      }),
    ).rejects.toThrow(/may not e-mail this document/);
  });
});
