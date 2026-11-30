import type { RecordRow } from '@fleeterp/contracts';
import type { QueryClient } from '@tanstack/react-query';
import { orpc } from '@/lib/orpc';

type RecordPage = { records: RecordRow[] };
type InfiniteRecordPages = { pages: RecordPage[] };

const isRecordPage = (data: unknown): data is RecordPage =>
  typeof data === 'object' &&
  data !== null &&
  Array.isArray((data as RecordPage).records);

const isInfinite = (data: unknown): data is InfiniteRecordPages =>
  typeof data === 'object' &&
  data !== null &&
  Array.isArray((data as InfiniteRecordPages).pages);

const patchRow = (
  row: RecordRow,
  recordId: string,
  values: Record<string, unknown>,
): RecordRow => (row.id === recordId ? { ...row, ...values } : row);

/**
 * Applies an edit to every cached list page and to the record's detail entry.
 *
 * Inline editing is the one place optimistic updates earn their complexity: a
 * table where the cell reverts for the length of a round-trip reads as a bug.
 * Everything else waits for the server.
 */
export const patchRecordInCaches = (
  queryClient: QueryClient,
  recordId: string,
  values: Record<string, unknown>,
): void => {
  queryClient.setQueriesData<unknown>(
    { queryKey: orpc.records.list.key() },
    (data: unknown) => {
      if (isInfinite(data)) {
        return {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            records: page.records.map((row) => patchRow(row, recordId, values)),
          })),
        };
      }

      if (isRecordPage(data)) {
        return {
          ...data,
          records: data.records.map((row) => patchRow(row, recordId, values)),
        };
      }

      return data;
    },
  );

  queryClient.setQueriesData<unknown>(
    { queryKey: orpc.records.get.key() },
    (data: unknown) => {
      if (typeof data !== 'object' || data === null) return data;

      const record = data as RecordRow;

      return record.id === recordId ? { ...record, ...values } : record;
    },
  );
};
