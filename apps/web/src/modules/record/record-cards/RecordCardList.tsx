import type {
  FieldMetadata,
  ObjectMetadata,
  RecordRow,
} from '@fleeterp/contracts';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef } from 'react';
import { cn } from '@/lib/cn';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { recordLabel } from '@/modules/object-metadata/utils/recordLabel';
import { Checkbox } from '@/ui/input/checkbox';
import { useSidePanelStore } from '../../side-panel/stores/sidePanelStore';
import { RecordRowActions } from '../record-actions/components/RecordRowActions';

// A card is two lines of field pairs under a title. Measured, like the table's
// rows, so a value that wraps does not put the list out of step with itself.
const ESTIMATED_CARD_HEIGHT = 112;
const OVERSCAN = 6;
const PREFETCH_ROWS_BEFORE_END = 10;

/**
 * The list screen on a phone.
 *
 * A record table is columns, and columns need width the screen does not have:
 * at 375px a twelve-column register shows one and a half of them, and reading a
 * row means dragging it past the viewport twice. So below the breakpoint the
 * same records, the same visible fields and the same selection render as a card
 * each — the first four fields the view carries, labelled, which is what a row
 * would have said anyway.
 *
 * Everything else is the table's: it is fed by the same query, it virtualises
 * the same way, it asks for the next page at the same distance from the end,
 * and the same row menu opens, previews and deletes a record.
 *
 * What it does not have is editing in place. The table starts that on a double
 * click, and a double tap is how a phone zooms — so a value is changed where a
 * phone has room to change it, which is the record's own page, one tap away
 * under the title.
 */
export type RecordCardListProps = {
  object: ObjectMetadata;
  records: RecordRow[];
  visibleFields: FieldMetadata[];
  selectedIds: ReadonlySet<string>;
  onOpen: (recordId: string) => void;
  onReachEnd: () => void;
  onToggleSelected: (recordId: string) => void;
  onDelete: ((recordIds: string[]) => void) | null;
};

const CARD_FIELD_LIMIT = 4;

export const RecordCardList = ({
  object,
  records,
  visibleFields,
  selectedIds,
  onOpen,
  onReachEnd,
  onToggleSelected,
  onDelete,
}: RecordCardListProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  // The identifier is already the card's title; repeating it as a pair below
  // would spend one of the four slots saying the same thing twice.
  const fields = visibleFields
    .filter((field) => field.name !== object.labelIdentifierFieldName)
    .slice(0, CARD_FIELD_LIMIT);

  const virtualizer = useVirtualizer({
    count: records.length,
    estimateSize: () => ESTIMATED_CARD_HEIGHT,
    getScrollElement: () => scrollRef.current,
    overscan: OVERSCAN,
  });

  const lastVirtualRow = virtualizer.getVirtualItems().at(-1);

  if (
    lastVirtualRow !== undefined &&
    lastVirtualRow.index >= records.length - PREFETCH_ROWS_BEFORE_END
  ) {
    onReachEnd();
  }

  return (
    <div className="h-full overflow-y-auto pr-1" ref={scrollRef}>
      <ul className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const record = records[virtualRow.index];

          if (record === undefined) return null;

          const isSelected = selectedIds.has(record.id);

          return (
            <li
              className="absolute inset-x-0 top-0 pb-2"
              data-index={virtualRow.index}
              key={record.id}
              ref={virtualizer.measureElement}
              style={{ transform: `translateY(${virtualRow.start}px)` }}
            >
              {/* Not a <button>: a card can contain a link — an email, a phone
                  number — and those may not nest inside one. */}
              <div
                className={cn(
                  'cursor-pointer rounded-lg border bg-card p-3 transition-colors focus-visible:-outline-offset-2',
                  isSelected
                    ? 'border-accent bg-accent/5'
                    : 'border-border hover:bg-muted/40',
                )}
                onClick={() => onOpen(record.id)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;

                  event.preventDefault();
                  onOpen(record.id);
                }}
                role="button"
                tabIndex={0}
              >
                <div className="flex items-start gap-1">
                  <p className="min-w-0 flex-1 truncate py-1 text-body font-medium">
                    {recordLabel(object, record, '—')}
                  </p>

                  {/* A 20px box is a 20px target. The pseudo-element takes the
                      hit area out to a thumb's width without taking the space
                      a second row of it would cost. */}
                  <Checkbox
                    aria-label="Select record"
                    checked={isSelected}
                    className="relative mx-2 mt-1.5 size-5 after:absolute after:-inset-2.5 after:content-['']"
                    onCheckedChange={() => onToggleSelected(record.id)}
                    onClick={(event) => event.stopPropagation()}
                  />

                  <RecordRowActions
                    className="size-9 opacity-100"
                    onDelete={onDelete}
                    onOpen={onOpen}
                    onPreview={(recordId) =>
                      useSidePanelStore
                        .getState()
                        .open({ objectName: object.namePlural, recordId })
                    }
                    recordId={record.id}
                  />
                </div>

                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {fields.map((field) => {
                    const { Display } = getFieldTypeDefinition(field.type);

                    return (
                      <div className="min-w-0" key={field.id}>
                        <dt className="truncate text-caption text-muted-foreground">
                          {field.label}
                        </dt>
                        <dd className="truncate">
                          <Display field={field} value={record[field.name]} />
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
