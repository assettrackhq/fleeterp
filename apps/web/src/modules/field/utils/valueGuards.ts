import type {
  addressValueSchema,
  currencyValueSchema,
  fileValueSchema,
} from '@fleeterp/contracts';
import type { z } from 'zod';

/**
 * Field values arrive as `unknown` because one component renders any field.
 * These narrow without parsing: the server already validated against
 * FIELD_VALUE_SCHEMAS, so a runtime parse in every table cell would cost a
 * schema walk per cell per render on a 20,000-row list.
 *
 * They return null rather than throwing — a malformed value should leave one
 * cell blank, not blank the screen.
 */
export type CurrencyValue = z.infer<typeof currencyValueSchema>;
export type AddressValue = z.infer<typeof addressValueSchema>;
export type FileValue = z.infer<typeof fileValueSchema>;

/**
 * A relation arrives resolved: `{ id, label }`, not a bare id. The record
 * service joins the target's `labelIdentifierFieldName` so a list never has to
 * issue one request per row to render a customer name.
 */
export type RelationChip = { id: string; label: string };

export const asString = (value: unknown): string | null =>
  typeof value === 'string' && value.length > 0 ? value : null;

export const asNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export const asBoolean = (value: unknown): boolean | null =>
  typeof value === 'boolean' ? value : null;

export const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const asRecord = (value: unknown): Record<string, unknown> | null =>
  isRecord(value) ? value : null;

export const asCurrency = (value: unknown): CurrencyValue | null =>
  isRecord(value) &&
  typeof value.amountMicros === 'number' &&
  typeof value.currencyCode === 'string'
    ? { amountMicros: value.amountMicros, currencyCode: value.currencyCode }
    : null;

export const asAddress = (value: unknown): AddressValue | null =>
  isRecord(value) ? (value as AddressValue) : null;

export const asFile = (value: unknown): FileValue | null =>
  isRecord(value) && typeof value.path === 'string'
    ? (value as FileValue)
    : null;

export const asFiles = (value: unknown): FileValue[] =>
  Array.isArray(value)
    ? value.map(asFile).filter((file): file is FileValue => file !== null)
    : [];

export const asRelationChip = (value: unknown): RelationChip | null =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.label === 'string'
    ? { id: value.id, label: value.label }
    : null;

type FlatValue = string | number | boolean | null;

/** A JSON object one level deep — a checklist, a set of named readings. */
export const asFlatRecord = (
  value: unknown,
): Record<string, FlatValue> | null =>
  isRecord(value) &&
  Object.values(value).every(
    (item) =>
      item === null ||
      typeof item === 'string' ||
      typeof item === 'number' ||
      typeof item === 'boolean',
  )
    ? (value as Record<string, FlatValue>)
    : null;
