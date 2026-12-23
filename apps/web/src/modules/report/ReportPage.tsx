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
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto pb-2">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-1 py-3">
        <h1 className="text-title font-semibold tracking-tight">
          {first?.label ?? 'Report'}
        </h1>
        <span className="text-body text-muted-foreground">
          {rows.length}
          {hasNextPage ? '+' : ''} rows
        </span>
      </header>

      {/* A report with no status column has nothing to filter by, and an
          "All" tab alone is a control that does nothing. */}
      {statuses.length > 0 && (
        <div className="-mx-1 flex items-center gap-1 overflow-x-auto border-b border-border px-1">
          <div className="flex min-w-max items-center gap-1">
            {[{ value: undefined, label: 'All' }, ...statuses].map((status) => (
              <button
                className={cn(
                  '-mb-px shrink-0 whitespace-nowrap rounded-t-lg border border-b-0 px-3 py-2 text-label font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  status.value === search.status
                    ? 'border-border bg-card text-foreground'
                    : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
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

      <div className="flex flex-wrap items-center gap-2 px-1 pt-1">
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

        <div className="ml-auto" />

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
        <div className="space-y-2 rounded-lg border border-border bg-card p-3">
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
          variant="outline"
        >
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  );
};
