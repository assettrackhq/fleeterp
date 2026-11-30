import type { FieldMetadata } from '@fleeterp/contracts';
import { assertNever } from '@fleeterp/shared';

import {
  formatDateTime,
  formatDay,
  formatMoney,
  formatMonth,
  type TextFormat,
} from '#/lib/format';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// `airCon` → `Air con`: the keys of a checklist are the only label it has.
const humanise = (key: string): string => {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
};

const scalarText = (value: unknown): string =>
  typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);

const labelOf = (value: unknown): string =>
  isObject(value) && typeof value.label === 'string'
    ? value.label
    : typeof value === 'string'
      ? value
      : '';

const nameOfFile = (value: unknown): string =>
  isObject(value) && typeof value.name === 'string' ? value.name : '';

const listText = (value: unknown, each: (item: unknown) => string): string =>
  Array.isArray(value) ? value.map(each).join(', ') : '';

const moneyText = (value: unknown, locale: string): string =>
  isObject(value) && typeof value.amountMicros === 'number'
    ? formatMoney(
        {
          amountMicros: value.amountMicros,
          currencyCode: String(value.currencyCode),
        },
        locale,
      )
    : '';

// A flat object — a checklist, a variant's details — reads as its pairs;
// anything deeper has no text form worth printing.
const pairsText = (value: unknown): string =>
  isObject(value)
    ? Object.entries(value)
        .filter(([, item]) => item !== null && typeof item !== 'object')
        .map(([key, item]) => `${humanise(key)}: ${scalarText(item)}`)
        .join(', ')
    : '';

/**
 * A stored value as a line of text, for a printed page or an e-mail — the
 * server's counterpart of the web app's `fieldValueToText`, and like it the
 * one place outside the field layer allowed to branch on a field's type.
 *
 * It reads a row as `requireRecord` returns it after `resolveRelations`: dates
 * as `Date`, money as `{ amountMicros, currencyCode }`, a relation as
 * `{ id, label }`.
 */
export const fieldText = (
  field: Pick<FieldMetadata, 'type' | 'options'>,
  value: unknown,
  format: TextFormat,
): string => {
  const { locale } = format;
  if (value === null || value === undefined) return '';

  const optionLabel = (item: unknown): string =>
    field.options?.find((option) => option.value === item)?.label ??
    String(item);

  switch (field.type) {
    case 'TEXT':
    case 'LONG_TEXT':
    case 'EMAIL':
    case 'PHONE':
    case 'LINK':
    case 'IMEI':
    case 'MSISDN':
    case 'UUID':
    case 'NUMBER':
      return String(value);

    case 'RELATION_TO_ONE':
      return labelOf(value);

    case 'RELATION_TO_MANY':
      return listText(value, labelOf);

    case 'CURRENCY':
      return moneyText(value, locale);

    case 'BOOLEAN':
      return scalarText(value === true);

    case 'DATE':
      return formatDay(value as Date | string, locale);

    case 'DATE_TIME':
      return formatDateTime(value as Date | string, format);

    case 'MONTH':
      return typeof value === 'string' ? formatMonth(value, locale) : '';

    case 'SELECT':
      return optionLabel(value);

    case 'MULTI_SELECT':
      return listText(value, optionLabel);

    case 'FILES':
      return listText(value, nameOfFile);

    case 'SIGNATURE':
      return 'Signed';

    case 'ADDRESS':
    case 'JSON':
      return pairsText(value);

    default:
      return assertNever(field.type);
  }
};

/**
 * Whether a field holds a drawn signature — a page draws it as an image
 * rather than writing it as text.
 */
export const isSignatureField = (field: Pick<FieldMetadata, 'type'>): boolean =>
  field.type === 'SIGNATURE';

/** The stored file a SIGNATURE value points at, or null when unsigned. */
export const signatureFileId = (value: unknown): string | null =>
  isObject(value) && typeof value.id === 'string' ? value.id : null;
