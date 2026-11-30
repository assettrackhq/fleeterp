import { recordPermission } from '@fleeterp/contracts';
import { readSheet } from 'read-excel-file/node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { customer as customerTable } from '#/db/schema/customer';
import { exportRecords, exportReport } from '#/modules/export/exportService';
import { postInvoice } from '#/modules/sales/invoicePosting';
import {
  makeCustomer,
  makeInvoice,
  makeJobForm,
  makeLine,
  makeProduct,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const csvLines = async (file: File) =>
  (await file.text()).replace(/^﻿/, '').split('\r\n');

describe('exporting lists and reports', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let invoiceNumber: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId, [
      'sales.post',
      recordPermission('invoices', 'read'),
    ]);

    // More than one page of the list, which reads 200 at a time — inserted
    // in one statement, because what is under test is the reading.
    await db.insert(customerTable).values(
      Array.from({ length: 201 }, (_, index) => ({
        workspaceId,
        recordNumber: `BULK${String(index).padStart(3, '0')}`,
        businessName: `Bulk ${String(index).padStart(3, '0')}`,
      })),
    );

    const customer = await makeCustomer(context, {
      businessName: 'Alpha, "the" Freight',
    });
    const invoice = await makeInvoice(context, {
      customerId: customer.id,
      invoiceDate: '2026-01-05',
    });

    await makeLine(context, 'invoice-lines', {
      documentId: invoice.id,
      productId: (await makeProduct(context)).id,
      quantity: 1,
    });
    await postInvoice(context, String(invoice.id));
    invoiceNumber = String(invoice.recordNumber);

    await makeJobForm(context, {
      customerId: customer.id,
      installEndAt: '2026-05-20T04:39:00.000Z',
    });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const exportList = (values: Record<string, unknown>) =>
    exportRecords(workspaceId, {
      objectName: 'customers',
      filters: [],
      sorts: [],
      format: 'csv',
      ...values,
    } as Parameters<typeof exportRecords>[1]);

  it('exports every row the search matches, not the page on screen', async () => {
    const file = await exportList({
      search: 'Bulk',
      fieldNames: ['businessName', 'paymentTerm'],
    });
    const lines = await csvLines(file);

    expect(file.name).toMatch(/^customers-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(lines[0]).toBe('Business name,Payment term (days)');
    expect(lines).toHaveLength(202);
    expect(new Set(lines.slice(1)).size).toBe(201);
  });

  it('quotes what would break a CSV', async () => {
    const lines = await csvLines(
      await exportList({ search: 'Alpha', fieldNames: ['businessName'] }),
    );

    expect(lines[1]).toBe('"Alpha, ""the"" Freight"');
  });

  it('keeps amounts and dates typed in a workbook', async () => {
    const file = await exportRecords(workspaceId, {
      objectName: 'invoices',
      filters: [],
      sorts: [],
      fieldNames: ['recordNumber', 'customerId', 'invoiceDate', 'total'],
      format: 'xlsx',
    });
    const [header, row] = await readSheet(
      Buffer.from(await file.arrayBuffer()),
    );

    // The header is the list's own labels, as in the CSV; what is new here
    // is that the values keep their types.
    expect(header).toHaveLength(4);
    expect(row).toEqual([
      invoiceNumber,
      'Alpha, "the" Freight',
      new Date('2026-01-05T00:00:00.000Z'),
      440,
    ]);
  });

  it('writes a time as the reader’s clock showed it', async () => {
    const [, row] = await csvLines(
      await exportRecords(workspaceId, {
        objectName: 'job-forms',
        filters: [],
        sorts: [],
        fieldNames: ['installEndAt'],
        format: 'csv',
        timeZone: 'Pacific/Port_Moresby',
      }),
    );

    expect(row).toBe('2026-05-20 14:39');
  });

  it('exports a report only for someone who may run it', async () => {
    const lines = await csvLines(
      await exportReport(context, {
        reportName: 'overdue-invoices',
        format: 'csv',
      }),
    );

    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain(invoiceNumber);

    await expect(
      exportReport(writeContextFor(workspaceId, []), {
        reportName: 'overdue-invoices',
        format: 'csv',
      }),
    ).rejects.toThrow(/may not run overdue invoices/);
  });
});
