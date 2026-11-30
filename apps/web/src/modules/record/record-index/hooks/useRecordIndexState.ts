import type { View, ViewFilter, ViewSort } from '@fleeterp/contracts';
import { getRouteApi } from '@tanstack/react-router';
import { cycleSort } from '../../record-sort/utils/cycleSort';
import type { RecordLayout } from '../recordIndexSearchSchema';

const route = getRouteApi('/_app/$objectSlug/');

/**
 * List state lives in the URL, so every read is a search param and every change
 * is a navigation. Keeping that in one hook is what stops the page component
 * from turning into a pile of `navigate({ search: … })` closures.
 *
 * The view supplies defaults; anything the URL states wins over it.
 */
export const useRecordIndexState = (view: View | undefined) => {
  const search = route.useSearch();
  const navigate = route.useNavigate();

  const filters = search.filters ?? view?.filters ?? [];
  const sorts = search.sorts ?? view?.sorts ?? [];
  const hiddenFields = search.hiddenFields ?? [];

  const setSorts = (next: ViewSort[]) => {
    navigate({
      search: (previous) => ({ ...previous, sorts: next, cursor: undefined }),
    });
  };

  return {
    search,
    filters,
    sorts,
    hiddenFields,
    layout: search.layout ?? 'table',

    setFilters: (next: ViewFilter[]) => {
      navigate({
        search: (previous) => ({
          ...previous,
          filters: next,
          cursor: undefined,
        }),
      });
    },

    setSorts,

    toggleSort: (fieldName: string) => setSorts(cycleSort(sorts, fieldName)),

    setSearchText: (value: string) => {
      navigate({
        search: (previous) => ({
          ...previous,
          search: value === '' ? undefined : value,
          cursor: undefined,
        }),
      });
    },

    toggleField: (fieldName: string) => {
      navigate({
        search: (previous) => ({
          ...previous,
          hiddenFields: hiddenFields.includes(fieldName)
            ? hiddenFields.filter((name) => name !== fieldName)
            : [...hiddenFields, fieldName],
        }),
      });
    },

    setLayout: (next: RecordLayout) => {
      navigate({
        search: (previous) => ({
          ...previous,
          layout: next === 'table' ? undefined : next,
        }),
      });
    },

    clearCreateFlag: () => {
      if (search.create !== true) return;

      navigate({ search: (previous) => ({ ...previous, create: undefined }) });
    },
  };
};
