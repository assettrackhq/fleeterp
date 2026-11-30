import { isFilterComplete, type View } from '@fleeterp/contracts';
import type { RecordIndexSearch } from '../recordIndexSearchSchema';

type Params = {
  objectName: string;
  search: RecordIndexSearch;
  view: View | undefined;
};

/**
 * The query a list screen runs, from the URL and the active view.
 *
 * Two rules live here and nowhere else: the URL wins over the view when it says
 * anything, and a filter is sent only once it has a value — picking a field
 * creates the clause before the value exists, and `status isAnyOf null` is a
 * 400 rather than an empty result.
 */
export const resolveRecordIndexQuery = ({
  objectName,
  search,
  view,
}: Params) => ({
  objectName,
  filters: (search.filters ?? view?.filters ?? []).filter(isFilterComplete),
  sorts: search.sorts ?? view?.sorts ?? [],
  search: search.search,
});
