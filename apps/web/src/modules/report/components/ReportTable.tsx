import type { FieldMetadata, RecordRow } from '@fleeterp/contracts';
import { Table2Icon } from 'lucide-react';
import { useRef } from 'react';
import { cn } from '@/lib/cn';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { EmptyState } from '@/ui/feedback/emptyState';
import { textAlignClass } from '../../record/record-table/alignment';

export type ReportTableProps = {
  fields: FieldMetadata[];
  rows: RecordRow[];
  onReachEnd: () => void;
};

// One page below the bottom, so the next page is already in flight when the
// last row comes into view.
const PREFETCH_PX = 400;

/**
 * A report is read-only: no selection, no inline editing, no row menu. It reads
 * every value through the same field type registry the record table does, so a
 * currency in a report is formatted by the same code that formats it on a
 * record.
 *
 * It stays a table at every width, because a report is read across — twenty
 * columns of one asset audit line are the point of it, and there is no record
 * behind a row to open instead. What a narrow screen gets is the first column
 * pinned: scrolled four columns to the right, a figure with nothing beside it
 * is not an answer to anything.
 *
 * The header is opaque rather than translucent for the same reason. A pinned
 * cell has the rest of its row sliding underneath it, and 60% of anything shows
 * what is behind it.
 */
export const ReportTable = ({ fields, rows, onReachEnd }: ReportTableProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (rows.length === 0) {
    return (
      <EmptyState
        description="Try a different search or filter."
        framed
        icon={Table2Icon}
        title="Nothing matches"
      />
    );
  }

  return (
    <div
      className="min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-card"
      onScroll={(event) => {
        const element = event.currentTarget;

        if (
          element.scrollHeight - element.scrollTop - element.clientHeight <
          PREFETCH_PX
        ) {
          onReachEnd();
        }
      }}
      ref={scrollRef}
    >
      <table className="w-max min-w-full border-collapse text-label">
        <thead className="sticky top-0 z-20 bg-muted">
          <tr>
            {fields.map((field, column) => (
              <th
                className={cn(
                  'h-record-row whitespace-nowrap border-b border-border px-3 text-caption font-medium text-muted-foreground',
                  textAlignClass(getFieldTypeDefinition(field.type).align),
                  column === 0 &&
                    'sticky left-0 z-10 border-r border-border bg-muted',
                )}
                key={field.id}
                scope="col"
              >
                {field.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              className="group border-b border-border last:border-b-0 hover:bg-muted"
              key={String(row.id ?? index)}
            >
              {fields.map((field, column) => {
                const { Display, align } = getFieldTypeDefinition(field.type);

                return (
                  <td
                    className={cn(
                      'h-record-row max-w-56 truncate px-3',
                      textAlignClass(align),
                      column === 0 &&
                        'sticky left-0 z-10 max-w-40 border-r border-border bg-card group-hover:bg-muted sm:max-w-56',
                    )}
                    key={field.id}
                  >
                    <Display field={field} value={row[field.name]} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
