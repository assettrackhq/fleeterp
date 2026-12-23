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
    // Like Routly's page tabs, sibling views sit beside the title and keep
    // their own scroller rather than pushing the records down as views wrap.
    <div className="flex min-w-0 max-w-full items-center gap-0.5 overflow-x-auto rounded-md bg-muted p-0.5">
      {views.map((view) => (
        <button
          className={cn(
            'h-control shrink-0 whitespace-nowrap rounded px-2.5 text-label font-medium pointer-coarse:h-11',
            view.id === activeId
              ? 'bg-card text-foreground'
              : 'text-muted-foreground hover:text-foreground',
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
  );
};
