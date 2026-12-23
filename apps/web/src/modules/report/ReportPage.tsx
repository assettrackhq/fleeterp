import type { RecordRow } from '@fleeterp/contracts';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { SearchIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { client, cursorPaging, orpc } from '@/lib/orpc';
import { Skeleton } from '@/ui/data-display/skeleton';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { ExportButton } from '../import-export/components/ExportButton';
import { ReportScopePicker } from './components/ReportScopePicker';
import { ReportTable } from './components/ReportTable';

const route = getRouteApi('/_app/reports/$reportName');

/**
 * Every report screen, the way `$objectSlug` is every list screen.
 *
 * The server sends the columns as field metadata, so this page renders a report
 * it has never heard of — and the CSV export is the same component the list
 * screens use, rather than the per-report exporter the legacy system ships.
 */
export const ReportPage = () => {
  const { reportName } = route.useParams();
  const search = route.useSearch();
  const navigate = route.useNavigate();

  const { data, isPending, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery(
      orpc.reports.run.infiniteOptions({
        input: (cursor: string | undefined) => ({
          reportName,
          search: search.search,
          status: search.status,
          scopeId: search.scopeId,
          cursor,
        }),
        ...cursorPaging,
      }),
    );

  const first = data?.pages[0];
  const rows = (data?.pages.flatMap((page) => page.rows) ?? []) as RecordRow[];
  const fields = first?.fields ?? [];
  const statuses = first?.statuses ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <header className="flex items-baseline gap-2">
        <h1 className="text-title font-serif font-semibold tracking-tight">
          {first?.label ?? 'Report'}
        </h1>
        <span className="text-sm text-muted-foreground">
          {rows.length}
          {hasNextPage ? '+' : ''} rows
        </span>
      </header>

      {/* A report with no status column has nothing to filter by, and an
          "All" tab alone is a control that does nothing. */}
      {statuses.length > 0 && (
        <div className="border-b border-border">
          <div className="-mb-px flex items-center gap-1 overflow-x-auto">
            {[{ value: undefined, label: 'All' }, ...statuses].map((status) => (
              <button
                className={cn(
                  'shrink-0 whitespace-nowrap border-b-2 px-2 py-1.5 text-sm',
                  status.value === search.status
                    ? 'border-accent text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
                key={status.label}
                onClick={() =>
                  void navigate({
                    search: (previous) => ({
                      ...previous,
                      status: status.value,
                    }),
                  })
                }
                type="button"
              >
                {status.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full min-w-40 sm:w-auto sm:max-w-xs sm:flex-1">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            onChange={(event) =>
              void navigate({
                search: (previous) => ({
                  ...previous,
                  search:
                    event.target.value === '' ? undefined : event.target.value,
                }),
              })
            }
            placeholder="Search…"
            value={search.search ?? ''}
          />
        </div>

        {first?.scope !== undefined && first?.scope !== null && (
          <ReportScopePicker
            label={first.scope.label}
            objectName={first.scope.objectName}
            onChange={(scopeId) =>
              void navigate({
                search: (previous) => ({ ...previous, scopeId }),
              })
            }
            value={search.scopeId}
          />
        )}

        <div className="hidden flex-1 sm:block" />

        <ExportButton
          onExport={(options) =>
            client.exports.report({
              reportName,
              search: search.search,
              status: search.status,
              scopeId: search.scopeId,
              ...options,
            })
          }
        />
      </div>

      {isPending && (
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      )}

      {!isPending && (
        <ReportTable
          fields={fields}
          onReachEnd={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          rows={rows}
        />
      )}

      {hasNextPage && (
        <Button
          className="self-center"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
          size="sm"
          variant="ghost"
        >
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  );
};
