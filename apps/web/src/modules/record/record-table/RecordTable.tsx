import type { FieldMetadata, RecordRow, ViewSort } from '@fleeterp/contracts';
import { useTable } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useMemo, useRef, useState } from 'react';
import { useSidePanelStore } from '../../side-panel/stores/sidePanelStore';
import { alignClassByFieldName } from './alignment';
import { RecordTableBody } from './components/RecordTableBody';
import { RecordTableHeader } from './components/RecordTableHeader';
import { type RecordTableFeatures, recordTableFeatures } from './features';
import { useRecordColumns } from './hooks/useRecordColumns';
import {
  type EditingCell,
  RecordTableContext,
  type RecordTableController,
} from './tableContext';

// Must match --record-table-row-height in styles/index.css. The virtualiser
// measures dynamically, but an accurate estimate is what keeps the scrollbar
// from jumping on a 20,000-row list — and rows are given that exact height
// below, so estimate and measurement agree.
const ESTIMATED_ROW_HEIGHT = 36;
const OVERSCAN = 8;
const PREFETCH_ROWS_BEFORE_END = 10;

export type RecordTableProps = {
  objectName: string;
  labelIdentifierFieldName: string;
  records: RecordRow[];
  visibleFields: FieldMetadata[];
  sorts: ViewSort[];
  selectedIds: ReadonlySet<string>;
  canEdit: boolean;
  onSortChange: (fieldName: string) => void;
  onRowClick: (record: RecordRow) => void;
  onReachEnd: () => void;
  onCellCommit: (recordId: string, fieldName: string, value: unknown) => void;
  onToggleSelected: (recordId: string) => void;
  onToggleAll: () => void;
  onDelete: ((recordIds: string[]) => void) | null;
};

export const RecordTable = ({
  objectName,
  labelIdentifierFieldName,
  records,
  visibleFields,
  sorts,
  selectedIds,
  canEdit,
  onSortChange,
  onRowClick,
  onReachEnd,
  onCellCommit,
  onToggleSelected,
  onToggleAll,
  onDelete,
}: RecordTableProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const columns = useRecordColumns(visibleFields, labelIdentifierFieldName);
  const alignClasses = useMemo(
    () => alignClassByFieldName(visibleFields),
    [visibleFields],
  );

  const controller = useMemo<RecordTableController>(
    () => ({
      editingCell,
      canEdit,
      startEditing: setEditingCell,
      cancelEditing: () => setEditingCell(null),
      commitEditing: (cell, value) => {
        setEditingCell(null);
        onCellCommit(cell.recordId, cell.fieldName, value);
      },
      selectedIds,
      toggleSelected: onToggleSelected,
      onDelete,
      onOpen: (recordId) => {
        const record = records.find((candidate) => candidate.id === recordId);

        if (record !== undefined) onRowClick(record);
      },
      onPreview: (recordId) =>
        useSidePanelStore.getState().open({ objectName, recordId }),
    }),
    [
      editingCell,
      canEdit,
      selectedIds,
      onToggleSelected,
      onDelete,
      onCellCommit,
      onRowClick,
      records,
      objectName,
    ],
  );

  const table = useTable<RecordTableFeatures, RecordRow>({
    features: recordTableFeatures,

    columns,
    data: records,
    getRowId: (row) => row.id,
  });

  const rowCount = table.getRowModel().rows.length;

  const virtualizer = useVirtualizer({
    count: rowCount,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    getScrollElement: () => scrollRef.current,
    overscan: OVERSCAN,
  });

  const lastVirtualRow = virtualizer.getVirtualItems().at(-1);

  // Prefetch the next page while the user is still scrolling through this one.
  if (
    lastVirtualRow !== undefined &&
    lastVirtualRow.index >= rowCount - PREFETCH_ROWS_BEFORE_END
  ) {
    onReachEnd();
  }

  const allSelected =
    records.length > 0 && records.every((record) => selectedIds.has(record.id));

  return (
    <RecordTableContext.Provider value={controller}>
      <div
        className="relative h-full overflow-auto rounded-lg border border-border bg-card"
        ref={scrollRef}
      >
        <table
          className="border-collapse text-label"
          // The columns set the width; `minWidth` then stretches the header and
          // the rows across a wider container, so a hover or a selection tint
          // covers the row rather than stopping at the last column.
          style={{ width: table.getTotalSize(), minWidth: '100%' }}
        >
          <RecordTableHeader
            alignClasses={alignClasses}
            allSelected={allSelected}
            onSortChange={onSortChange}
            onToggleAll={onToggleAll}
            sorts={sorts}
            table={table}
          />
          <RecordTableBody
            onRowClick={onRowClick}
            selectedIds={selectedIds}
            table={table}
            virtualizer={virtualizer}
          />
        </table>
      </div>
    </RecordTableContext.Provider>
  );
};
