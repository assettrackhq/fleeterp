import type { FieldMetadata } from '@fleeterp/contracts';
import { assertNever } from '@fleeterp/shared';

/**
 * What a field holds in a record that does not exist yet.
 *
 * Metadata wins when it carries a default; otherwise the answer is the type's
 * own empty value — which is `null` for most, but not for the types where null
 * is not a state the input can represent.
 *
 * Like `fieldValueToText`, the switch lives inside `record-field/` because this
 * is the one folder allowed to know about field types.
 */
export const defaultFieldValue = (field: FieldMetadata): unknown => {
  if (field.defaultValue !== null) return field.defaultValue;

  switch (field.type) {
    // A checkbox is off, not absent.
    case 'BOOLEAN':
      return false;

    case 'MULTI_SELECT':
    case 'RELATION_TO_MANY':
    case 'FILES':
      return [];

    // A required single-select has to start somewhere, and the first option is
    // the one the catalogue lists first for exactly this reason.
    case 'SELECT':
      return field.isNullable ? null : (field.options?.[0]?.value ?? null);

    case 'TEXT':
    case 'LONG_TEXT':
    case 'NUMBER':
    case 'CURRENCY':
    case 'DATE':
    case 'DATE_TIME':
    case 'MONTH':
    case 'EMAIL':
    case 'PHONE':
    case 'LINK':
    case 'UUID':
    case 'IMEI':
    case 'MSISDN':
    case 'RELATION_TO_ONE':
    case 'SIGNATURE':
    case 'ADDRESS':
    case 'JSON':
      return null;

    default:
      return assertNever(field.type);
  }
};
