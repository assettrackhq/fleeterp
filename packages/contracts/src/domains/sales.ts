import { z } from 'zod';

/**
 * The verbs of the sales documents.
 *
 * Each input names the record and nothing else. A client that could name the
 * status an invoice should end up in could reach `posted` without the document
 * ever having been checked — the same reason the SIM batch actions take only a
 * batch id.
 */
export const quotationConvertSchema = z.object({ quotationId: z.uuid() });

export const invoiceActionSchema = z.object({ invoiceId: z.uuid() });

export const subscriptionRunSchema = z.object({ subscriptionId: z.uuid() });

export const creditNoteActionSchema = z.object({ creditNoteId: z.uuid() });

export const jobFormInvoiceSchema = z.object({ jobFormId: z.uuid() });

export const conversionResultSchema = z.object({
  invoiceId: z.uuid(),
  // The number the toast shows: "invoiced as TP-INV001882" is the one thing a
  // user checks afterwards.
  recordNumber: z.string(),
  lines: z.number().int(),
});

export const invoiceResultSchema = z.object({
  invoiceId: z.uuid(),
  recordNumber: z.string(),
  status: z.string(),
});

export const raisedCreditNoteSchema = z.object({
  creditNoteId: z.uuid(),
  recordNumber: z.string(),
  lines: z.number().int(),
});

export const creditNoteResultSchema = z.object({
  creditNoteId: z.uuid(),
  recordNumber: z.string(),
  status: z.string(),
});

export const runResultSchema = z.object({
  subscriptionId: z.uuid(),
  invoiceId: z.uuid(),
  recordNumber: z.string(),
  lines: z.number().int(),
  nextRunAt: z.date(),
});

export type ConversionResult = z.infer<typeof conversionResultSchema>;
export type InvoiceResult = z.infer<typeof invoiceResultSchema>;
export type RunResult = z.infer<typeof runResultSchema>;
export type RaisedCreditNote = z.infer<typeof raisedCreditNoteSchema>;
export type CreditNoteResult = z.infer<typeof creditNoteResultSchema>;
