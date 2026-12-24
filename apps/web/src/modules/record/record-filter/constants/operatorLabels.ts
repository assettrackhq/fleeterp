import type { FilterOperator } from '@fleeterp/contracts';

// How each operator reads in a chip. The keys come from the contract, so an
// operator added there fails to compile until it has a wording here.
export const OPERATOR_LABEL: Record<FilterOperator, string> = {
  is: 'is',
  isNot: 'is not',
  contains: 'contains',
  doesNotContain: 'does not contain',
  startsWith: 'starts with',
  gt: '>',
  gte: '≥',
  lt: '<',
  lte: '≤',
  between: 'between',
  inNextDays: 'in next',
  isEmpty: 'is empty',
  isNotEmpty: 'is not empty',
  isAnyOf: 'is any of',
  isNoneOf: 'is none of',
};
