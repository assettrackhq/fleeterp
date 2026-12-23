import type {
  ActivityEntry,
  FieldMetadata,
  ObjectMetadata,
} from '@fleeterp/contracts';
import { useInfiniteQuery } from '@tanstack/react-query';
import { HistoryIcon } from 'lucide-react';
import { cursorPaging, orpc } from '@/lib/orpc';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { formatDateTime } from '@/modules/field/utils/format';
import { Skeleton } from '@/ui/data-display/skeleton';
import { Button } from '@/ui/input/button';
import { ACTION_LABEL } from '../utils/actionLabel';

export type RecordActivityPanelProps = {
  object: ObjectMetadata;
  recordId: string;
};

/**
 * One side of one change. Values are rendered through the field type registry
 * rather than stringified here, so a currency in the history reads the way it
 * reads on the record and a relation shows its label.
 */
const ChangeValue = ({
  field,
  value,
}: {
  field: FieldMetadata;
  value: unknown;
}) => {
  const { Display } = getFieldTypeDefinition(field.type);

  return (
    <span className="truncate">
      <Display field={field} value={value} />
    </span>
  );
};

const ChangeLine = ({
  field,
  change,
  action,
}: {
  field: FieldMetadata;
  change: { from: unknown; to: unknown };
  action: ActivityEntry['action'];
}) => (
  <div className="flex flex-col gap-1 text-label sm:flex-row sm:items-baseline sm:gap-2">
    <span className="shrink-0 truncate text-muted-foreground sm:w-36">
      {field.label}
    </span>

    {action === 'updated' && (
      <>
        <span className="min-w-0 text-muted-foreground line-through sm:max-w-[40%]">
          <ChangeValue field={field} value={change.from} />
        </span>
        <span className="text-muted-foreground">→</span>
      </>
    )}

    <span className="min-w-0 flex-1">
      <ChangeValue field={field} value={change.to} />
    </span>
  </div>
);

/**
 * What happened to this record, newest first.
 *
 * The log is written by the generic mutation service, so this panel works for
 * every object without knowing which one it is showing — the field labels and
 * the renderers both come from the same metadata the rest of the page uses.
 */
export const RecordActivityPanel = ({
  object,
  recordId,
}: RecordActivityPanelProps) => {
  const { data, isPending, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery(
      orpc.records.activity.infiniteOptions({
        input: (cursor: string | undefined) => ({
          objectName: object.namePlural,
          recordId,
          cursor,
        }),
        ...cursorPaging,
      }),
    );

  const entries = data?.pages.flatMap((page) => page.entries) ?? [];
  const fieldsByName = new Map(
    object.fields.map((field) => [field.name, field] as const),
  );

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <header className="flex h-head items-center gap-2 border-b border-border px-4">
        <HistoryIcon className="size-4 text-muted-foreground" />
        <h2 className="text-field font-semibold">History</h2>
      </header>

      {isPending && (
        <div className="space-y-2 p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      )}

      {!isPending && entries.length === 0 && (
        <p className="px-4 py-6 text-center text-label text-muted-foreground">
          Nothing recorded yet
        </p>
      )}

      <ul>
        {entries.map((entry) => (
          <li
            className="space-y-1.5 border-b border-border/60 px-4 py-3 last:border-b-0"
            key={entry.id}
          >
            <p className="flex flex-wrap items-baseline gap-x-1.5 text-body">
              <span className="font-medium">
                {entry.actorName ?? 'Someone'}
              </span>{' '}
              <span className="text-muted-foreground">
                {ACTION_LABEL[entry.action]} · {formatDateTime(entry.at)}
              </span>
            </p>

            {Object.entries(entry.changes).map(([name, change]) => {
              const field = fieldsByName.get(name);

              // A field removed from the catalogue after the entry was written
              // has no label to show it under, and a raw column name is worse
              // than nothing.
              if (field === undefined) return null;

              return (
                <ChangeLine
                  action={entry.action}
                  change={change}
                  field={field}
                  key={name}
                />
              );
            })}
          </li>
        ))}
      </ul>

      {hasNextPage && (
        <div className="border-t border-border p-2">
          <Button
            className="w-full"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            size="sm"
            variant="ghost"
          >
            {isFetchingNextPage ? 'Loading…' : 'Show earlier changes'}
          </Button>
        </div>
      )}
    </section>
  );
};
