import type { RecordRow } from '@fleeterp/contracts';
import type { Virtualizer } from '@tanstack/react-virtual';
import { cn } from '@/lib/cn';
import type { RecordTableInstance } from '../tableInstance';

/**
 * Only the rows the viewport can show are in the DOM; the tbody is given the
 * full scroll height and each row is translated into place, which is what lets
 * a 20,000-row list scroll like a short one.
 */
export const RecordTableBody = ({
  table,
  virtualizer,
  selectedIds,
  onRowClick,
}: {
  table: RecordTableInstance;
  virtualizer: Virtualizer<HTMLDivElement, Element>;
  selectedIds: ReadonlySet<string>;
  onRowClick: (record: RecordRow) => void;
}) => {
  const rows = table.getRowModel().rows;

  return (
    <tbody style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
      {virtualizer.getVirtualItems().map((virtualRow) => {
        const row = rows[virtualRow.index];

        if (row === undefined) return null;

        const isSelected = selectedIds.has(row.id);

        return (
          <tr
            className={cn(
              'group/row absolute flex w-full cursor-pointer border-b border-border/60 transition-colors focus-visible:-outline-offset-2',
              isSelected
                ? 'bg-accent/5'
                : 'hover:bg-muted focus-visible:bg-muted',
            )}
            data-index={virtualRow.index}
            key={row.id}
            onClick={() => onRowClick(row.original)}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget || event.repeat) return;
              if (event.key !== 'Enter' && event.key !== ' ') return;

              event.preventDefault();
              onRowClick(row.original);
            }}
            ref={virtualizer.measureElement}
            style={{
              height: 'var(--record-table-row-height)',
              transform: `translateY(${virtualRow.start}px)`,
            }}
            tabIndex={0}
          >
            {row.getVisibleCells().map((cell) => (
              <td
                className="h-full shrink-0 overflow-hidden"
                key={cell.id}
                style={{ width: cell.column.getSize() }}
              >
                <table.FlexRender cell={cell} />
              </td>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
};
