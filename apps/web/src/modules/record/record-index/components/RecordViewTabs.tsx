import type { ObjectMetadata } from '@fleeterp/contracts';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { cn } from '@/lib/cn';
import { orpc } from '@/lib/orpc';

const route = getRouteApi('/_app/$objectSlug/');

/**
 * The tab bar is the object's views. The legacy equivalent is `page.counters` —
 * a fixed list the server hardcodes per module, which no user can extend.
 */
export const RecordViewTabs = ({ object }: { object: ObjectMetadata }) => {
  const search = route.useSearch();
  const navigate = route.useNavigate();

  const { data: views } = useQuery(
    orpc.views.listForObject.queryOptions({
      input: { objectName: object.namePlural },
    }),
  );

  if (views === undefined || views.length === 0) return null;

  const activeId = search.viewId ?? views.find((view) => view.isDefault)?.id;

  return (
    // The rule is the parent's and the scroller is pulled onto it, so an object
    // with more views than the screen is wide scrolls its tabs instead of
    // wrapping them into a second row that pushes the table down.
    <div className="border-b border-border">
      <div className="-mb-px flex items-center gap-1 overflow-x-auto">
        {views.map((view) => (
          <button
            className={cn(
              'shrink-0 whitespace-nowrap border-b-2 px-2 py-1.5 text-sm',
              view.id === activeId
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
            key={view.id}
            onClick={() =>
              navigate({
                search: () => ({
                  viewId: view.id,
                  filters: view.filters,
                  sorts: view.sorts,
                }),
              })
            }
            type="button"
          >
            {view.name}
          </button>
        ))}
      </div>
    </div>
  );
};
