import type {
  FieldMetadata,
  ObjectMetadata,
  RecordRow,
} from '@fleeterp/contracts';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { recordLabel } from '@/modules/object-metadata/utils/recordLabel';
import { ToneBadge } from '@/ui/data-display/toneBadge';
import { Button } from '@/ui/input/button';

export type RecordBoardProps = {
  object: ObjectMetadata;
  records: RecordRow[];
  groupByField: FieldMetadata;
  cardFields: FieldMetadata[];
  canEdit: boolean;
  /** More pages exist than are loaded, so no column's count is final yet. */
  hasMore: boolean;
  onLoadMore: () => void;
  onOpen: (recordId: string) => void;
  onMove: (recordId: string, value: string) => void;
};

const UNGROUPED = '__ungrouped';

/**
 * The same records the table shows, grouped by a select field. A board is a
 * renderer over the existing query — which is the point of reserving
 * `type: 'BOARD'` in the view enum from day one: adding kanban is a component,
 * not a migration.
 *
 * Dragging a card writes the group field, so a status change is one gesture
 * instead of open → edit → save.
 */
export const RecordBoard = ({
  object,
  records,
  groupByField,
  cardFields,
  canEdit,
  hasMore,
  onLoadMore,
  onOpen,
  onMove,
}: RecordBoardProps) => {
  const [dragOverValue, setDragOverValue] = useState<string | null>(null);

  const columns = [
    ...(groupByField.options ?? []),
    ...(groupByField.isNullable
      ? [
          {
            value: UNGROUPED,
            label: 'None',
            tone: 'neutral' as const,
            position: 99,
          },
        ]
      : []),
  ];

  return (
    <div className="flex h-full min-h-0 gap-3 overflow-x-auto pb-2">
      {columns.map((option) => {
        const columnRecords = records.filter((record) => {
          const value = record[groupByField.name];

          return option.value === UNGROUPED
            ? value === null || value === undefined
            : value === option.value;
        });

        return (
          <section
            className={cn(
              'flex h-full w-72 shrink-0 flex-col rounded-lg border border-border bg-muted/50',
              dragOverValue === option.value && 'border-accent bg-accent/5',
            )}
            aria-label={option.label}
            key={option.value}
            onDragLeave={() => setDragOverValue(null)}
            onDragOver={(event) => {
              if (!canEdit) return;

              event.preventDefault();
              setDragOverValue(option.value);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragOverValue(null);

              const recordId = event.dataTransfer.getData('text/plain');

              if (recordId !== '' && option.value !== UNGROUPED) {
                onMove(recordId, option.value);
              }
            }}
            role="group"
          >
            <header className="flex h-head shrink-0 items-center gap-2 border-b border-border px-3">
              <ToneBadge tone={option.tone}>{option.label}</ToneBadge>
              <span className="text-caption text-muted-foreground">
                {columnRecords.length}
                {hasMore ? '+' : ''}
              </span>
            </header>

            <div
              className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2"
              // The board shows the pages the list has loaded; scrolling a
              // column to its end asks for the next one, like the table does.
              onScroll={(event) => {
                const { scrollTop, scrollHeight, clientHeight } =
                  event.currentTarget;

                if (hasMore && scrollHeight - scrollTop - clientHeight < 200) {
                  onLoadMore();
                }
              }}
            >
              {columnRecords.map((record) => (
                <div
                  // A card is not a <button>: it can contain links (an email,
                  // a phone number) and those may not nest inside one.
                  className="cursor-pointer rounded-md border border-border bg-card p-3 text-left transition-colors hover:border-accent/40"
                  draggable={canEdit}
                  key={record.id}
                  onClick={() => onOpen(record.id)}
                  onDragStart={(event) =>
                    event.dataTransfer.setData('text/plain', record.id)
                  }
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return;

                    event.preventDefault();
                    onOpen(record.id);
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <p className="truncate text-body font-medium">
                    {recordLabel(object, record, '—')}
                  </p>
                  <dl className="mt-2 space-y-1">
                    {cardFields.map((field) => {
                      const { Display } = getFieldTypeDefinition(field.type);

                      return (
                        <div
                          className="flex items-center gap-1 text-caption text-muted-foreground"
                          key={field.id}
                        >
                          <dt className="shrink-0">{field.label}:</dt>
                          <dd className="min-w-0 truncate">
                            <Display field={field} value={record[field.name]} />
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              ))}

              {columnRecords.length === 0 && !hasMore && (
                <p className="px-2 py-6 text-center text-label text-muted-foreground">
                  Empty
                </p>
              )}

              {hasMore && (
                <Button
                  className="w-full"
                  onClick={onLoadMore}
                  size="sm"
                  variant="ghost"
                >
                  Load more
                </Button>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
};
