import type { FieldMetadata } from '@fleeterp/contracts';

import type { TextFormat } from '#/lib/format';
import { fieldText } from './fieldText';

/**
 * A value as a spreadsheet cell: what it is, not how it is drawn.
 *
 * A count, an amount and a date stay a number and a date, so the sheet can
 * sum them, sort them and filter them — which is why anyone asks for Excel
 * rather than a PDF. Everything else is the text a printed page shows
 * (`fieldText`), which is also why this sits beside it: the two are the only
 * places on the server that read a field's type to present a value.
 *
 * An amount becomes a floating-point number here. That is what a spreadsheet
 * cell is; the file is for reading and adding up, not for writing back.
 */
export type SheetCell =
  | { kind: 'text'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'money'; value: number; currencyCode: string }
  | { kind: 'date'; value: Date }
  | { kind: 'dateTime'; value: Date };

const asDate = (value: unknown): Date | null =>
  value instanceof Date || typeof value === 'string' ? new Date(value) : null;

const asMoney = (value: unknown): SheetCell | null => {
  if (typeof value !== 'object' || value === null) return null;

  const { amountMicros, currencyCode } = value as Record<string, unknown>;

  return typeof amountMicros === 'number'
    ? {
        kind: 'money',
        value: amountMicros / 1_000_000,
        currencyCode: String(currencyCode),
      }
    : null;
};

const textCell = (text: string): SheetCell | null =>
  text === '' ? null : { kind: 'text', value: text };

/** Reads the wire form a list or a report returns: dates as ISO strings. */
export const fieldCell = (
  field: Pick<FieldMetadata, 'type' | 'options'>,
  value: unknown,
  format: TextFormat,
): SheetCell | null => {
  if (value === null || value === undefined) return null;

  switch (field.type) {
    case 'NUMBER':
      return typeof value === 'number'
        ? { kind: 'number', value }
        : textCell(String(value));

    case 'CURRENCY':
      return asMoney(value);

    case 'DATE':
    case 'DATE_TIME': {
      const date = asDate(value);

      if (date === null) return null;

      return field.type === 'DATE'
        ? { kind: 'date', value: date }
        : { kind: 'dateTime', value: date };
    }

    default:
      return textCell(fieldText(field, value, format));
  }
};
