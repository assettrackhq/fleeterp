import { z } from 'zod';
import { viewFilterSchema, viewSortSchema } from './view';

// One request shape for every list screen, every picker and every export.
// The same object serialises into URL search params and into an oRPC input.
export const recordQuerySchema = z.object({
  objectName: z.string(),
  filters: z.array(viewFilterSchema).default([]),
  sorts: z.array(viewSortSchema).default([]),
  // Free-text search across the object's searchable fields.
  search: z.string().optional(),
  // Cursor pagination — offset pagination breaks on 19k-row tables the moment
  // someone edits a record while paging.
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
  groupByFieldName: z.string().optional(),
});

export const recordPageSchema = z.object({
  records: z.array(z.record(z.string(), z.unknown())),
  nextCursor: z.string().nullable(),
  totalCount: z.number().int(),
});

export type RecordQuery = z.infer<typeof recordQuerySchema>;
export type RecordPage = z.infer<typeof recordPageSchema>;

/**
 * One row of that page.
 *
 * A record is an untyped bag on purpose: one table component renders every
 * object in the catalogue, and the shape is described by metadata at runtime
 * rather than by a generated type per entity. The id is the one thing the
 * engine always sends, because every screen needs something to key and link
 * by. Type safety returns at the edges — the server validates each value
 * against the field's own schema, and each value is narrowed on the client by
 * the Display or Input component for its type.
 */
export type RecordRow = { id: string } & Record<string, unknown>;

/**
 * Pickers are a separate shape from list queries on purpose. A relation field
 * needs an id and a label, and nothing else — serving the full list payload
 * into a dropdown would hand customer contact details to anyone who can open a
 * form.
 */
export const recordPickerQuerySchema = z.object({
  objectName: z.string(),
  search: z.string().optional(),
  // Pre-resolve these ids even when they do not match the search, so an already
  // selected value still renders its label.
  selectedIds: z.array(z.uuid()).default([]),
  // Set when the field's relation declares a scope: only rows whose
  // `fieldName` equals `value` are offered. The field name is validated
  // against the target's metadata, so it cannot name an arbitrary column.
  scope: z.object({ fieldName: z.string(), value: z.string() }).nullish(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const pickerOptionSchema = z.object({
  id: z.uuid(),
  label: z.string(),
  // One line of disambiguating context, e.g. a customer number under a name.
  hint: z.string().nullable(),
});

export const pickerPageSchema = z.object({
  options: z.array(pickerOptionSchema),
  hasMore: z.boolean(),
});

export type RecordPickerQuery = z.infer<typeof recordPickerQuerySchema>;
export type PickerOption = z.infer<typeof pickerOptionSchema>;
export type PickerPage = z.infer<typeof pickerPageSchema>;

/**
 * Writes. The values are validated field by field on the server against
 * `FIELD_VALUE_SCHEMAS`, because which fields exist is metadata rather than
 * something a static schema can know.
 */
export const recordValuesSchema = z.record(z.string(), z.unknown());

export const recordCreateSchema = z.object({
  objectName: z.string(),
  values: recordValuesSchema,
});

export const recordUpdateSchema = z.object({
  objectName: z.string(),
  recordId: z.uuid(),
  // Only the fields that changed: a partial write, so two people editing
  // different columns of the same row do not overwrite each other.
  values: recordValuesSchema,
});

export const recordDeleteSchema = z.object({
  objectName: z.string(),
  recordIds: z.array(z.uuid()).min(1).max(200),
});

export type RecordCreateInput = z.infer<typeof recordCreateSchema>;
export type RecordUpdateInput = z.infer<typeof recordUpdateSchema>;
export type RecordDeleteInput = z.infer<typeof recordDeleteSchema>;
