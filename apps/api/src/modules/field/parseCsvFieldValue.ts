import type { FieldMetadata, FieldType } from '@fleeterp/contracts';
import { assertNever } from '@fleeterp/shared';
import { ORPCError } from '@orpc/server';

const jsonValue = (field: FieldMetadata, value: string): unknown => {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    throw new ORPCError('BAD_REQUEST', {
      message: `${field.label} must be valid JSON`,
      data: { field: field.name },
    });
  }
};

/** CSV carries text; the field registry capability restores the wire value. */
export const parseCsvFieldValue = (
  field: FieldMetadata,
  value: string,
): unknown => {
  const type: FieldType = field.type;

  switch (type) {
    case 'NUMBER':
      return Number(value);
    case 'BOOLEAN':
      if (['true', 'yes', '1'].includes(value.toLowerCase())) return true;
      if (['false', 'no', '0'].includes(value.toLowerCase())) return false;
      return value;
    case 'MULTI_SELECT':
    case 'RELATION_TO_MANY':
      return value.split('|').map((part) => part.trim());
    case 'CURRENCY':
    case 'FILES':
    case 'SIGNATURE':
    case 'ADDRESS':
    case 'JSON':
      return jsonValue(field, value);
    case 'TEXT':
    case 'LONG_TEXT':
    case 'DATE':
    case 'DATE_TIME':
    case 'MONTH':
    case 'SELECT':
    case 'EMAIL':
    case 'PHONE':
    case 'LINK':
    case 'UUID':
    case 'IMEI':
    case 'MSISDN':
    case 'RELATION_TO_ONE':
      return value;
    default:
      return assertNever(type);
  }
};
