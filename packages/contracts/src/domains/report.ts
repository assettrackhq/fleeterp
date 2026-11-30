import { z } from 'zod';
import { fieldMetadataSchema } from '../metadata/objectMetadata';

/**
 * Reports are read-only joins across objects — the screens where the answer
 * spans two tables and no record is being edited.
 *
 * A report describes its own columns in the response, as ordinary
 * `FieldMetadata`, so the client renders one through the same Display
 * components and the same CSV export as a list screen. The alternative — a
 * bespoke component per report — is how the legacy system ends up with
 * `ExcelExportSimCardOnAsset`.
 */
export const reportSummarySchema = z.object({
  name: z.string(),
  label: z.string(),
  description: z.string(),
  icon: z.string(),
});

export const reportQuerySchema = z.object({
  reportName: z.string(),
  search: z.string().optional(),
  // Reports carry one status filter, which is what the legacy tab bar is.
  status: z.string().optional(),
  // The record a scoped report is read for. The asset audit is one customer's
  // fleet — the legacy print route is keyed on `{customer_id}` for the same
  // reason — so the report says which object it is scoped to and the screen
  // sends back the id that was picked.
  scopeId: z.string().uuid().optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
});

export const reportPageSchema = z.object({
  label: z.string(),
  // Set when the report is read one record at a time; the screen renders a
  // picker for this object and puts the choice in `scopeId`.
  scope: z.object({ objectName: z.string(), label: z.string() }).nullable(),
  // The columns, in order, as the client should render them.
  fields: z.array(fieldMetadataSchema),
  rows: z.array(z.record(z.string(), z.unknown())),
  // The status values this report can be filtered by, for its tab bar.
  statuses: z.array(
    z.object({ value: z.string(), label: z.string(), tone: z.string() }),
  ),
  nextCursor: z.string().nullable(),
});

export type ReportSummary = z.infer<typeof reportSummarySchema>;
export type ReportQuery = z.infer<typeof reportQuerySchema>;
export type ReportPage = z.infer<typeof reportPageSchema>;
