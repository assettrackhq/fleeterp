import type { ObjectMetadata } from '@fleeterp/contracts';
import { useQueries } from '@tanstack/react-query';
import { orpc } from '@/lib/orpc';

const RECORD_RESULT_LIMIT = 5;
const MIN_SEARCH_LENGTH = 2;

/**
 * One picker query per object in the catalogue, so a customer number and an
 * asset serial are found by the same keystrokes.
 *
 * `records.picker` returns an id, a label and one hint — a search dropdown has
 * no business receiving full records.
 */
export const useRecordSearch = (
  objects: ObjectMetadata[],
  search: string,
  isEnabled: boolean,
) => {
  const results = useQueries({
    queries: objects.map((object) => ({
      ...orpc.records.picker.queryOptions({
        input: {
          objectName: object.namePlural,
          search,
          selectedIds: [],
          limit: RECORD_RESULT_LIMIT,
        },
      }),
      enabled: isEnabled && search.trim().length >= MIN_SEARCH_LENGTH,
    })),
  });

  return {
    groups: objects
      .map((object, index) => ({
        object,
        options: results[index]?.data?.options ?? [],
      }))
      .filter((group) => group.options.length > 0),
    isFetching: results.some((result) => result.isFetching),
  };
};
