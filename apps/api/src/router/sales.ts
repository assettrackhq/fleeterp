import {
  conversionResultSchema,
  creditNoteActionSchema,
  creditNoteResultSchema,
  invoiceActionSchema,
  invoiceResultSchema,
  jobFormInvoiceSchema,
  quotationConvertSchema,
  raisedCreditNoteSchema,
  runResultSchema,
  subscriptionRunSchema,
} from '@fleeterp/contracts';
import { convertQuotation } from '#/modules/sales/convertQuotation';
import { postCreditNote } from '#/modules/sales/creditNotePosting';
import { raiseCreditNote } from '#/modules/sales/creditNotes';
import { invoiceJobForm } from '#/modules/sales/invoiceJobForm';
import {
  cancelInvoice,
  payInvoice,
  postInvoice,
} from '#/modules/sales/invoicePosting';
import { runSubscription } from '#/modules/sales/subscriptionRun';
import { protectedProcedure, requirePermission } from './base';
import { toWriteContext } from './context';

/**
 * What the sales documents do, as opposed to what they are.
 *
 * Each of these writes rows in a second table or moves money's state, so none
 * of them is an update to a field — the same reason the SIM batch actions are
 * procedures. The permission is declared twice on purpose: once here, so the
 * route cannot exist without one, and once inside the service, because the
 * service is what the billing job calls and a guard only at the edge is a guard
 * one caller can skip.
 */
export const salesRouter = {
  convertQuotation: protectedProcedure
    .use(requirePermission('sales.convert'))
    .input(quotationConvertSchema)
    .output(conversionResultSchema)
    .handler(({ input, context }) =>
      convertQuotation(toWriteContext(context), input.quotationId),
    ),

  invoiceJobForm: protectedProcedure
    .use(requirePermission('sales.convert'))
    .input(jobFormInvoiceSchema)
    .output(conversionResultSchema)
    .handler(({ input, context }) =>
      invoiceJobForm(toWriteContext(context), input.jobFormId),
    ),

  postInvoice: protectedProcedure
    .use(requirePermission('sales.post'))
    .input(invoiceActionSchema)
    .output(invoiceResultSchema)
    .handler(({ input, context }) =>
      postInvoice(toWriteContext(context), input.invoiceId),
    ),

  payInvoice: protectedProcedure
    .use(requirePermission('sales.pay'))
    .input(invoiceActionSchema)
    .output(invoiceResultSchema)
    .handler(({ input, context }) =>
      payInvoice(toWriteContext(context), input.invoiceId),
    ),

  cancelInvoice: protectedProcedure
    .use(requirePermission('sales.post'))
    .input(invoiceActionSchema)
    .output(invoiceResultSchema)
    .handler(({ input, context }) =>
      cancelInvoice(toWriteContext(context), input.invoiceId),
    ),

  raiseCreditNote: protectedProcedure
    .use(requirePermission('sales.post'))
    .input(invoiceActionSchema)
    .output(raisedCreditNoteSchema)
    .handler(({ input, context }) =>
      raiseCreditNote(toWriteContext(context), input.invoiceId),
    ),

  postCreditNote: protectedProcedure
    .use(requirePermission('sales.post'))
    .input(creditNoteActionSchema)
    .output(creditNoteResultSchema)
    .handler(({ input, context }) =>
      postCreditNote(toWriteContext(context), input.creditNoteId),
    ),

  runSubscription: protectedProcedure
    .use(requirePermission('sales.run'))
    .input(subscriptionRunSchema)
    .output(runResultSchema)
    .handler(({ input, context }) =>
      runSubscription(toWriteContext(context), input.subscriptionId),
    ),
};
