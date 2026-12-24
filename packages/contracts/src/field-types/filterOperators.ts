import type { FieldType } from './FieldType';

export const FILTER_OPERATORS = [
  'is',
  'isNot',
  'contains',
  'doesNotContain',
  'startsWith',
  'gt',
  'gte',
  'lt',
  'lte',
  'between',
  'inNextDays',
  'isEmpty',
  'isNotEmpty',
  'isAnyOf',
  'isNoneOf',
] as const;

export type FilterOperator = (typeof FILTER_OPERATORS)[number];

// Operators that are complete on their own — there is nothing to compare to.
export const VALUELESS_OPERATORS = [
  'isEmpty',
  'isNotEmpty',
] as const satisfies readonly FilterOperator[];

// Operators whose value is a list, not a scalar.
export const LIST_VALUE_OPERATORS = [
  'isAnyOf',
  'isNoneOf',
  'between',
] as const satisfies readonly FilterOperator[];

const TEXTUAL = [
  'is',
  'isNot',
  'contains',
  'doesNotContain',
  'startsWith',
  'isEmpty',
  'isNotEmpty',
] as const satisfies readonly FilterOperator[];

const NUMERIC = [
  'is',
  'isNot',
  'gt',
  'gte',
  'lt',
  'lte',
  'between',
  'isEmpty',
  'isNotEmpty',
] as const satisfies readonly FilterOperator[];

const ENUMERABLE = [
  'isAnyOf',
  'isNoneOf',
  'isEmpty',
  'isNotEmpty',
] as const satisfies readonly FilterOperator[];

// One table, consumed by the filter dropdown on the client and by the SQL
// builder on the server — an operator the UI cannot offer is an operator the
// API will reject.
export const FILTER_OPERATORS_BY_FIELD_TYPE = {
  TEXT: TEXTUAL,
  LONG_TEXT: TEXTUAL,
  EMAIL: TEXTUAL,
  PHONE: TEXTUAL,
  LINK: TEXTUAL,
  IMEI: TEXTUAL,
  MSISDN: TEXTUAL,
  UUID: ['is', 'isNot', 'isAnyOf', 'isNoneOf'],
  NUMBER: NUMERIC,
  CURRENCY: NUMERIC,
  DATE: [...NUMERIC, 'inNextDays'],
  DATE_TIME: [...NUMERIC, 'inNextDays'],
  MONTH: NUMERIC,
  BOOLEAN: ['is'],
  SELECT: ENUMERABLE,
  MULTI_SELECT: ENUMERABLE,
  RELATION_TO_ONE: ENUMERABLE,
  RELATION_TO_MANY: ENUMERABLE,
  ADDRESS: TEXTUAL,
  FILES: ['isEmpty', 'isNotEmpty'],
  SIGNATURE: ['isEmpty', 'isNotEmpty'],
  JSON: ['isEmpty', 'isNotEmpty'],
} as const satisfies Record<FieldType, readonly FilterOperator[]>;
