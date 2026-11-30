import type { FieldMetadata } from '@fleeterp/contracts';
import { assertNever } from '@fleeterp/shared';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatMonth,
  formatNumber,
} from './format';
import {
  asBoolean,
  asCurrency,
  asFiles,
  asNumber,
  asString,
  asStringArray,
} from './valueGuards';

/**
 * A field value as plain text, for CSV export, clipboard and print.
 *
 * This switch lives inside `record-field/` on purpose — it is the one folder
 * allowed to know about field types. Everything outside it calls this function
 * instead of growing its own `if (field.type === …)`.
 */
export const fieldValueToText = (
  field: FieldMetadata,
  value: unknown,
): string => {
  if (value === null || value === undefined) return '';

  switch (field.type) {
    case 'TEXT':
    case 'LONG_TEXT':
    case 'EMAIL':
    case 'PHONE':
    case 'LINK':
    case 'IMEI':
    case 'MSISDN':
    case 'UUID':
    case 'RELATION_TO_ONE':
      return asString(value) ?? String(value);

    case 'NUMBER': {
      const number = asNumber(value);

      return number === null ? '' : formatNumber(number);
    }

    case 'CURRENCY': {
      const currency = asCurrency(value);

      return currency === null ? '' : formatCurrency(currency);
    }

    case 'BOOLEAN': {
      const boolean = asBoolean(value);

      return boolean === null ? '' : boolean ? 'Yes' : 'No';
    }

    case 'DATE': {
      const iso = asString(value);

      return iso === null ? '' : formatDate(iso);
    }

    case 'DATE_TIME': {
      const iso = asString(value);

      return iso === null ? '' : formatDateTime(iso);
    }

    case 'MONTH': {
      const month = asString(value);

      return month === null ? '' : formatMonth(month);
    }

    case 'SELECT': {
      const selected = asString(value);
      const option = field.options?.find((item) => item.value === selected);

      return option?.label ?? selected ?? '';
    }

    case 'MULTI_SELECT': {
      const selected = asStringArray(value);

      return selected
        .map(
          (item) =>
            field.options?.find((option) => option.value === item)?.label ??
            item,
        )
        .join(', ');
    }

    case 'RELATION_TO_MANY':
      return asStringArray(value).join(', ');

    case 'FILES':
      return asFiles(value)
        .map((file) => file.name)
        .join(', ');

    case 'SIGNATURE':
      return asString(value) === null ? '' : 'Signed';

    case 'ADDRESS':
    case 'JSON':
      return JSON.stringify(value);

    default:
      return assertNever(field.type);
  }
};
