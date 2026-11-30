import type { ViewFilter, ViewSort } from '@fleeterp/contracts';
import { cursorPaging, orpc } from '@/lib/orpc';

type Params = {
  objectName: string;
  filters: ViewFilter[];
  sorts: ViewSort[];
  search?: string;
};

/**
 * One definition of the list query, used by the route loader and by the
 * component. Two definitions would be two cache entries, and the prefetch would
 * warm the one nobody reads.
 */
export const recordIndexQueryOptions = ({
  objectName,
  filters,
  sorts,
  search,
}: Params) =>
  orpc.records.list.infiniteOptions({
    input: (cursor: string | undefined) => ({
      objectName,
      filters,
      sorts,
      search,
      cursor,
    }),
    ...cursorPaging,
  });
