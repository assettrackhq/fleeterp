import { recordPermission } from '@fleeterp/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { create } from '#/metadata/recordMutationService';
import { listReports, runReport } from '#/modules/report/registry';
import { postInvoice } from '#/modules/sales/invoicePosting';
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

const daysAgo = (days: number): string =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

describe('finance reports', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let alphaId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId, [
      'sales.post',
      'sales.pay',
      recordPermission('invoices', 'read'),
    ]);

    const productId = String((await makeProduct(context)).id);
    // Due the day they are dated, so an invoice's age is how long ago that was.
    alphaId = String(
      (await makeCustomer(context, { businessName: 'Alpha', paymentTerm: 0 }))
        .id,
    );
    const bravoId = String(
      (await makeCustomer(context, { businessName: 'Bravo', paymentTerm: 0 }))
        .id,
    );

    // One line, 440.00 with GST.
    const invoice = async (
      customerId: string,
      age: number,
      { post = true, paid = 0 } = {},
    ) => {
      const row = await makeInvoice(context, {
        customerId,
        invoiceDate: daysAgo(age),
      });
      const invoiceId = String(row.id);

      await makeLine(context, 'invoice-lines', {
        documentId: invoiceId,
        productId,
        quantity: 1,
      });

      if (post) await postInvoice(context, invoiceId);

      if (paid > 0) {
        await create(context, {
          objectName: 'payments',
          values: { invoiceId, amount: pgk(paid), paymentDate: daysAgo(0) },
        });
      }
    };

    await invoice(alphaId, 0);
    await invoice(alphaId, 10);
    await invoice(alphaId, 45, { paid: 100 });
    await invoice(bravoId, 120);
    // Owes nothing: a draft, and one paid in full.
    await invoice(bravoId, 200, { post: false });
    await invoice(bravoId, 5, { paid: 440 });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const run = (reportName: string, query = {}) =>
    runReport(context, { reportName, limit: 50, ...query });

  it('ages what each customer owes by how long it has been due', async () => {
    const page = await run('receivables-aging');

    expect(page.rows).toEqual([
      expect.objectContaining({
        customerName: 'Alpha',
        currency: 'PGK',
        openInvoices: 3,
        notYetDue: pgk(440),
        days1To30: pgk(440),
        days31To60: pgk(340),
        // Nothing in them: empty, not zero.
        days61To90: null,
        over90Days: null,
        totalDue: pgk(1220),
      }),
      expect.objectContaining({
        customerName: 'Bravo',
        currency: 'PGK',
        openInvoices: 1,
        over90Days: pgk(440),
        totalDue: pgk(440),
      }),
    ]);
    expect(page.fields.map((field) => field.type)).toEqual([
      'TEXT',
      'TEXT',
      'NUMBER',
      ...Array(6).fill('CURRENCY'),
    ]);
  });

  it('pages customers by name', async () => {
    const first = await run('receivables-aging', { limit: 1 });
    const second = await run('receivables-aging', {
      limit: 1,
      cursor: first.nextCursor ?? '',
    });

    expect(first.rows.map((row) => row.customerName)).toEqual(['Alpha']);
    expect(second.rows.map((row) => row.customerName)).toEqual(['Bravo']);
    expect(second.nextCursor).toBeNull();
  });

  it('lists what is overdue oldest first, for one customer when scoped', async () => {
    const all = await run('overdue-invoices');

    expect(all.rows.map((row) => row.daysOverdue)).toEqual([120, 45, 10]);
    expect(all.rows[1]).toMatchObject({
      customerName: 'Alpha',
      dueDate: daysAgo(45),
      amountPaid: pgk(100),
      balanceDue: pgk(340),
    });

    const alpha = await run('overdue-invoices', { scopeId: alphaId });

    expect(alpha.rows.map((row) => row.daysOverdue)).toEqual([45, 10]);
  });

  it('adds up the posted invoices month by month, newest first', async () => {
    const { rows } = await run('sales-by-month');
    const months = rows.map((row) => String(row.month));
    const total = (key: string) =>
      rows.reduce(
        (sum, row) => sum + (row[key] as { amountMicros: number }).amountMicros,
        0,
      );

    expect(months).toEqual([...months].sort().reverse());
    // Five posted — the draft is not a sale.
    expect(rows.reduce((sum, row) => sum + Number(row.invoiceCount), 0)).toBe(
      5,
    );
    expect(total('total')).toBe(pgk(2200).amountMicros);
    expect(total('amountPaid')).toBe(pgk(540).amountMicros);
    expect(total('balanceDue')).toBe(pgk(1660).amountMicros);
  });

  it('is neither listed nor run for someone who cannot see invoices', async () => {
    const clerk = writeContextFor(workspaceId, []);

    expect(
      listReports(clerk.permissions).map((report) => report.name),
    ).not.toContain('receivables-aging');
    await expect(
      runReport(clerk, { reportName: 'receivables-aging', limit: 50 }),
    ).rejects.toThrow(/may not run receivables aging/);
  });
});
