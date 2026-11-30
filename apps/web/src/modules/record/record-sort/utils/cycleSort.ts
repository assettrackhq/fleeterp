import type { ViewSort } from '@fleeterp/contracts';

/** Clicking a header cycles the column: ascending, descending, unsorted. */
export const cycleSort = (sorts: ViewSort[], fieldName: string): ViewSort[] => {
  const current = sorts.find((sort) => sort.fieldName === fieldName);

  if (current === undefined) return [{ fieldName, direction: 'asc' }];

  return current.direction === 'asc' ? [{ fieldName, direction: 'desc' }] : [];
};
