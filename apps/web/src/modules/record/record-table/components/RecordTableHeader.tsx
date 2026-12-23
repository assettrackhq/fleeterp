import type { ViewSort } from '@fleeterp/contracts';
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Checkbox } from '@/ui/input/checkbox';
import type { RecordTableInstance } from '../tableInstance';

/**
 * Sticky column headers. Every header but the two bookkeeping columns is a
 * button, because clicking a column title to sort by it is the gesture people
 * arrive with.
 */
export const RecordTableHeader = ({
  table,
  sorts,
  alignClasses,
  allSelected,
  onSortChange,
  onToggleAll,
}: {
  table: RecordTableInstance;
  sorts: ViewSort[];
  alignClasses: ReadonlyMap<string, string>;
  allSelected: boolean;
  onSortChange: (fieldName: string) => void;
  onToggleAll: () => void;
}) => (
  <thead className="sticky top-0 z-10 bg-muted text-foreground">
    {table.getHeaderGroups().map((headerGroup) => (
      <tr className="flex" key={headerGroup.id}>
        {headerGroup.headers.map((header) => {
          const sort = sorts.find((item) => item.fieldName === header.id);

          return (
            <th
              aria-sort={
                sort === undefined
                  ? undefined
                  : sort.direction === 'asc'
                    ? 'ascending'
                    : 'descending'
              }
              className="flex shrink-0 items-center border-b border-border px-3 text-label font-medium text-muted-foreground"
              key={header.id}
              style={{
                width: header.getSize(),
                height: 'var(--record-table-header-height)',
              }}
            >
              {header.id === '__select' && (
                <Checkbox
                  aria-label="Select all loaded rows"
                  checked={allSelected}
                  onCheckedChange={onToggleAll}
                />
              )}

              {header.id !== '__select' && header.id !== '__actions' && (
                <button
                  className={cn(
                    'flex w-full items-center gap-1 truncate rounded-sm hover:text-accent',
                    alignClasses.get(header.id) ?? 'justify-start',
                  )}
                  onClick={() => onSortChange(header.id)}
                  type="button"
                >
                  <span className="truncate">
                    {String(header.column.columnDef.header)}
                  </span>
                  {sort?.direction === 'asc' && (
                    <ArrowUpIcon className="size-3 shrink-0" />
                  )}
                  {sort?.direction === 'desc' && (
                    <ArrowDownIcon className="size-3 shrink-0" />
                  )}
                </button>
              )}
            </th>
          );
        })}
      </tr>
    ))}
  </thead>
);
