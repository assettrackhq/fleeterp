import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { activityLog } from '#/db/schema/activityLog';
import { invoice } from '#/db/schema/invoice';
import { workspaceProfile } from '#/db/schema/workspaceProfile';
import { BILLING_NOT_CONFIGURED_MESSAGE } from '#/modules/sales/billingSnapshot';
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

describe('billing readiness when posting an invoice', () => {
  let workspaceId: string;
  let customerId: string;
  let productId: string;
  let context: ReturnType<typeof writeContextFor>;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);
    const customer = await makeCustomer(context);
    customerId = String(customer.id);
    const product = await makeProduct(context, {
      price: { amountMicros: 100_000_000, currencyCode: 'AUD' },
    });
    productId = String(product.id);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  it('allows a real zero percent tax rate to post', async () => {
    await db
      .update(workspaceProfile)
      .set({
        currencyCode: 'AUD',
        taxName: 'No tax',
        taxRateBps: 0,
        isTaxInclusive: false,
        locale: 'en-AU',
        timeZone: 'Australia/Sydney',
      })
      .where(eq(workspaceProfile.workspaceId, workspaceId));
    const row = await makeInvoice(context, { customerId });
    const invoiceId = String(row.id);
    await makeLine(context, 'invoice-lines', {
      documentId: row.id,
      productId,
      quantity: 1,
    });

    await expect(postInvoice(context, invoiceId)).resolves.toMatchObject({
      invoiceId,
      status: 'posted',
    });
  });

  it.each([
    { currencyCode: '', taxName: 'GST' },
    { currencyCode: 'AUD', taxName: '' },
  ])(
    'refuses missing billing: $currencyCode / $taxName',
    async ({ currencyCode, taxName }) => {
      await db
        .update(workspaceProfile)
        .set({ currencyCode, taxName })
        .where(eq(workspaceProfile.workspaceId, workspaceId));
      const [draft] = await db
        .insert(invoice)
        .values({
          workspaceId,
          customerId,
          recordNumber: `DRAFT-${currencyCode === '' ? 'CURRENCY' : 'TAX'}`,
          currencyCode: 'AUD',
          taxName: 'No tax',
          taxRateBps: 0,
          isTaxInclusive: false,
        })
        .returning({ id: invoice.id });
      if (draft === undefined) throw new Error('Draft was not inserted');

      await expect(postInvoice(context, draft.id)).rejects.toMatchObject({
        code: 'PRECONDITION_FAILED',
        message: BILLING_NOT_CONFIGURED_MESSAGE,
      });

      const [after] = await db
        .select({ status: invoice.status, postedAt: invoice.postedAt })
        .from(invoice)
        .where(
          and(eq(invoice.workspaceId, workspaceId), eq(invoice.id, draft.id)),
        );
      expect(after).toMatchObject({ status: 'unposted', postedAt: null });
      const activity = await db
        .select({ id: activityLog.id })
        .from(activityLog)
        .where(
          and(
            eq(activityLog.workspaceId, workspaceId),
            eq(activityLog.recordId, draft.id),
          ),
        );
      expect(activity).toEqual([]);
    },
  );
});
