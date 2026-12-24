import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { db } from '#/db/client';
import { organization } from '#/db/schema/auth';
import { workspaceProfile } from '#/db/schema/workspaceProfile';
import { create } from '#/metadata/recordMutationService';
import { uploadAttachment } from '#/modules/attachment/attachmentService';
import { fileStorage } from '#/modules/file-storage/fileStorage';
import { emailDocument, printRecord } from '#/modules/print/printService';
import { raiseCreditNote } from '#/modules/sales/creditNotes';
import { postInvoice } from '#/modules/sales/invoicePosting';
import { updateDocumentSettings } from '#/modules/workspace/documentSettingsService';
import {
  getProfile,
  updateProfile,
  upsertEmailAccount,
} from '#/modules/workspace/profileService';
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

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==',
  'base64',
);
const READ = [
  'quotations:read',
  'invoices:read',
  'credit-notes:read',
  'job-forms:read',
];

describe('printed documents', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let customerId: string;
  let productId: string;
  let documents: readonly (readonly [string, string])[] = [];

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
      bankIban: null,
      bankSwift: null,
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

  it('prints every document with an uploaded logo and without one', async () => {
    const quotation = await makeQuotation(context, { customerId });
    const { invoiceId } = await partPaidInvoice();
    const creditNote = await raiseCreditNote(context, invoiceId);
    const jobForm = await makeJobForm(context, {
      customerId,
      makeModel: 'Toyota Hilux',
    });
    documents = [
      ['quotations', String(quotation.id)],
      ['invoices', invoiceId],
      ['credit-notes', creditNote.creditNoteId],
      ['job-forms', String(jobForm.id)],
    ] as const;

    for (const [objectName, recordId] of documents) {
      const document = await printRecord(context, objectName, recordId);

      expect(document.bytes.subarray(0, 5).toString()).toBe('%PDF-');
      expect(document.bytes.includes('/Subtype /Image')).toBe(false);
    }

    const profile = await getProfile(workspaceId);
    const logo = await uploadAttachment(workspaceId, context.userId, {
      name: 'company.png',
      type: 'image/png',
      bytes: PNG,
    });

    await updateProfile(workspaceId, context.userId, {
      ...profile,
      logoPath: logo.path,
    });

    for (const [objectName, recordId] of documents) {
      const document = await printRecord(context, objectName, recordId);

      expect(document.bytes.subarray(0, 5).toString()).toBe('%PDF-');
      expect(document.bytes.includes('/Subtype /Image')).toBe(true);
    }

    await updateProfile(workspaceId, context.userId, {
      ...profile,
      logoPath: null,
    });
  });

  it('omits an unreadable stored logo without changing other profile settings', async () => {
    const logo = await uploadAttachment(workspaceId, context.userId, {
      name: 'logo.png',
      type: 'image/png',
      bytes: PNG,
    });
    const profile = await updateProfile(workspaceId, context.userId, {
      ...(await getProfile(workspaceId)),
      logoPath: logo.path,
    });
    const read = vi
      .spyOn(fileStorage, 'read')
      .mockRejectedValue(new Error('Stored bytes are unavailable'));

    try {
      await expect(
        updateProfile(workspaceId, context.userId, {
          ...profile,
          name: 'Acme Tracking Renamed',
        }),
      ).resolves.toMatchObject({
        name: 'Acme Tracking Renamed',
        logoPath: logo.path,
      });

      expect((await getProfile(workspaceId)).logoPath).toBe(logo.path);

      for (const [objectName, recordId] of documents) {
        expect(
          (await printRecord(context, objectName, recordId)).bytes.includes(
            '/Subtype /Image',
          ),
        ).toBe(false);
      }

      await expect(
        updateProfile(workspaceId, context.userId, {
          ...(await getProfile(workspaceId)),
          logoPath: null,
        }),
      ).resolves.toMatchObject({ logoPath: null });
    } finally {
      read.mockRestore();
      await updateProfile(workspaceId, context.userId, {
        ...(await getProfile(workspaceId)),
        logoPath: null,
      });
    }
  });

  it('refuses corrupt images before they can break document printing', async () => {
    const cases = [
      {
        name: 'corrupt.png',
        type: 'image/png',
        bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      },
      {
        name: 'corrupt.jpg',
        type: 'image/jpeg',
        bytes: Buffer.from([0xff, 0xd8]),
      },
    ];

    for (const file of cases) {
      const logo = await uploadAttachment(workspaceId, context.userId, file);
      const profile = await getProfile(workspaceId);

      await expect(
        updateProfile(workspaceId, context.userId, {
          ...profile,
          logoPath: logo.path,
        }),
      ).rejects.toThrow(/Upload a PNG or JPEG/);
    }

    await expect(
      updateProfile(workspaceId, context.userId, {
        ...(await getProfile(workspaceId)),
        logoPath: (
          await uploadAttachment(workspaceId, context.userId, {
            name: 'logo.jpg',
            type: 'image/jpeg',
            bytes: JPEG,
          })
        ).path,
      }),
    ).resolves.toMatchObject({ logoPath: expect.stringMatching(/^\/files\//) });
  });

  it('treats a legacy external logo URL as no uploaded logo', async () => {
    await updateProfile(
      workspaceId,
      context.userId,
      await getProfile(workspaceId),
    );
    await db
      .update(workspaceProfile)
      .set({ logoUrl: 'https://example.com/legacy.png' })
      .where(eq(workspaceProfile.workspaceId, workspaceId));

    const profile = await getProfile(workspaceId);

    expect(profile.logoPath).toBeNull();
    await expect(
      updateProfile(workspaceId, context.userId, profile),
    ).resolves.toMatchObject({ logoPath: null });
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
          status: 'in_stock',
          serialNumber: 'MULTI-PRINT-1',
          imei: '123456789012345',
        })
      ).id,
    );
    const secondAssetId = String(
      (
        await makeAsset(context, {
          assetNameId,
          status: 'in_stock',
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
