import { z } from 'zod';

export const IMPORT_OBJECT_NAMES = [
  'customers',
  'assets',
  'sim-cards',
] as const;
export const importObjectNameSchema = z.enum(IMPORT_OBJECT_NAMES);
export type ImportObjectName = z.infer<typeof importObjectNameSchema>;

export const duplicateModeSchema = z.enum(['skip', 'update']);
export type DuplicateMode = z.infer<typeof duplicateModeSchema>;

export const importRunInputSchema = z.object({
  objectName: importObjectNameSchema,
  fileName: z.string().trim().min(1).max(255),
  csv: z
    .string()
    .min(1)
    .max(5 * 1024 * 1024),
  duplicateMode: duplicateModeSchema,
});
export type ImportRunInput = z.infer<typeof importRunInputSchema>;

export const importLatestInputSchema = z.object({
  objectName: importObjectNameSchema,
});
export type ImportLatestInput = z.infer<typeof importLatestInputSchema>;

export const importErrorSchema = z.object({
  row: z.number().int().positive(),
  column: z.string().min(1),
  message: z.string().min(1),
});
export type ImportError = z.infer<typeof importErrorSchema>;

export const importJobSchema = z.object({
  id: z.uuid(),
  objectName: importObjectNameSchema,
  fileName: z.string(),
  status: z.enum(['running', 'completed', 'failed']),
  duplicateMode: duplicateModeSchema,
  totalRows: z.number().int().nonnegative(),
  createdCount: z.number().int().nonnegative(),
  updatedCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  errors: z.array(importErrorSchema),
  startedAt: z.iso.datetime({ offset: true }),
  completedAt: z.iso.datetime({ offset: true }).nullable(),
});
export type ImportJob = z.infer<typeof importJobSchema>;

export const importJobResultSchema = importJobSchema.nullable();

export const importFailedRowsInputSchema = z.object({
  jobId: z.uuid(),
});
export type ImportFailedRowsInput = z.infer<typeof importFailedRowsInputSchema>;

export const importFileSchema = z.object({
  fileName: z.string(),
  content: z.string(),
});
export type ImportFile = z.infer<typeof importFileSchema>;
