import { z } from 'zod';
import { recordQuerySchema } from '../metadata/recordQuery';
import { reportQuerySchema } from './report';

/**
 * A list or a report as a file: every row the filter matches, not the page on
 * screen — the legacy `*.export` actions, which hand back an Excel workbook.
 */
export const EXPORT_FORMATS = ['xlsx', 'csv'] as const;

export const exportFormatSchema = z.enum(EXPORT_FORMATS);
export type ExportFormat = z.infer<typeof exportFormatSchema>;

const exportOptions = {
  format: exportFormatSchema,
  // The reader's IANA zone, so a time in the file is the time on the screen.
  timeZone: z.string().max(64).optional(),
};

export const recordExportSchema = recordQuerySchema
  .omit({ cursor: true, limit: true, groupByFieldName: true })
  .extend({
    // The columns, in order — what the list shows. Every field when omitted.
    fieldNames: z.array(z.string()).min(1).optional(),
    ...exportOptions,
  });

export const reportExportSchema = reportQuerySchema
  .omit({ cursor: true, limit: true })
  .extend(exportOptions);

export type RecordExport = z.infer<typeof recordExportSchema>;
export type ReportExport = z.infer<typeof reportExportSchema>;
