import type {
  FieldMetadata,
  ObjectMetadata,
  RecordRow,
  ViewSort,
} from '@fleeterp/contracts';
import { InboxIcon } from 'lucide-react';
import { COMPACT_QUERY, useMediaQuery } from '@/lib/useMediaQuery';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { Skeleton } from '@/ui/data-display/skeleton';
import { EmptyState } from '@/ui/feedback/emptyState';
import { RecordSelectionBar } from '../../record-actions/components/RecordSelectionBar';
import { RecordBoard } from '../../record-board/RecordBoard';
import { RecordCardList } from '../../record-cards/RecordCardList';
import { RecordTable } from '../../record-table/RecordTable';
import type { RecordLayout } from '../recordIndexSearchSchema';

export type RecordIndexContentProps = {
  object: ObjectMetadata;
  records: RecordRow[];
  visibleFields: FieldMetadata[];
  sorts: ViewSort[];
  layout: RecordLayout;
  groupByField: FieldMetadata | undefined;
  hasMore: boolean;
  isPending: boolean;
  selectedIds: ReadonlySet<string>;
  canEdit: boolean;
  onSortChange: (fieldName: string) => void;
  onOpen: (recordId: string) => void;
  onReachEnd: () => void;
  onCellCommit: (recordId: string, fieldName: string, value: unknown) => void;
  onToggleSelected: (recordId: string) => void;
  onToggleAll: () => void;
  onClearSelection: () => void;
  onDelete: ((recordIds: string[]) => void) | null;
};

/**
 * Which renderer a list uses. Splitting this out of the page keeps the page
 * about state and this file about presentation — and means adding a calendar
 * view later touches one branch here.
 */
export const RecordIndexContent = ({
  object,
  records,
  visibleFields,
  sorts,
  layout,
  groupByField,
  hasMore,
  isPending,
  selectedIds,
  canEdit,
  onSortChange,
  onOpen,
  onReachEnd,
  onCellCommit,
  onToggleSelected,
  onToggleAll,
  onClearSelection,
  onDelete,
}: RecordIndexContentProps) => {
  const isCompact = useMediaQuery(COMPACT_QUERY);

  if (isPending) {
    return (
      <div className="flex-1 space-y-2 rounded-lg border border-border bg-card p-3">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <EmptyState
        className="flex-1"
        description={`No ${inSentence(object.labelPlural)} match the current filters.`}
        framed
        icon={InboxIcon}
        title="Nothing here"
      />
    );
  }

  if (layout === 'board' && groupByField !== undefined) {
    return (
      <RecordBoard
        canEdit={canEdit}
        cardFields={visibleFields
          .filter(
            (field) =>
              field.name !== object.labelIdentifierFieldName &&
              field.name !== groupByField.name,
          )
          .slice(0, 3)}
        groupByField={groupByField}
        hasMore={hasMore}
        object={object}
        onLoadMore={onReachEnd}
        onMove={(recordId, value) =>
          onCellCommit(recordId, groupByField.name, value)
        }
        onOpen={onOpen}
        records={records}
      />
    );
  }

  return (
    <div className="relative min-h-0 flex-1">
      {isCompact ? (
        <RecordCardList
          object={object}
          onDelete={onDelete}
          onOpen={onOpen}
          onReachEnd={onReachEnd}
          onToggleSelected={onToggleSelected}
          records={records}
          selectedIds={selectedIds}
          visibleFields={visibleFields}
        />
      ) : (
        <RecordTable
          canEdit={canEdit}
          labelIdentifierFieldName={object.labelIdentifierFieldName}
          objectName={object.namePlural}
          onCellCommit={onCellCommit}
          onDelete={onDelete}
          onReachEnd={onReachEnd}
          onRowClick={(record) => onOpen(record.id)}
          onSortChange={onSortChange}
          onToggleAll={onToggleAll}
          onToggleSelected={onToggleSelected}
          records={records}
          selectedIds={selectedIds}
          sorts={sorts}
          visibleFields={visibleFields}
        />
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
        <RecordSelectionBar
          onClear={onClearSelection}
          onDelete={onDelete === null ? null : () => onDelete([...selectedIds])}
          onSelectAll={
            isCompact && selectedIds.size < records.length ? onToggleAll : null
          }
          selectedCount={selectedIds.size}
        />
      </div>
    </div>
  );
};
