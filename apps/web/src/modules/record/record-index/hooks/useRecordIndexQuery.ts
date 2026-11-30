import type { RecordRow, ViewFilter, ViewSort } from '@fleeterp/contracts';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { recordIndexQueryOptions } from '../recordIndexQueryOptions';

type Params = {
  objectName: string;
  filters: ViewFilter[];
  sorts: ViewSort[];
  search?: string;
};

/**
 * Cursor-based infinite scrolling. Not a page number anywhere: the legacy
 * `?page=N` over 20,000 assets shifts its window whenever someone edits a
 * record mid-scroll, silently duplicating and skipping rows.
 */
export const useRecordIndexQuery = (params: Params) => {
  const query = useInfiniteQuery(recordIndexQueryOptions(params));

  const records = useMemo(
    () =>
      (query.data?.pages ?? []).flatMap((page) => page.records) as RecordRow[],
    [query.data],
  );

  return { ...query, records };
};
