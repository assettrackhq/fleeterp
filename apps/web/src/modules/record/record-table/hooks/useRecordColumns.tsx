import type { FieldMetadata, RecordRow } from '@fleeterp/contracts';
import { createColumnHelper } from '@tanstack/react-table';
import { useMemo } from 'react';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { Checkbox } from '@/ui/input/checkbox';
import { RecordRowActions } from '../../record-actions/components/RecordRowActions';
import type { RecordTableFeatures } from '../features';
import { RecordTableCell } from '../RecordTableCell';
import { useRecordTableController } from './useRecordTableController';

const columnHelper = createColumnHelper<RecordTableFeatures, RecordRow>();

const SELECT_COLUMN_WIDTH = 40;
const ACTIONS_COLUMN_WIDTH = 44;

const SelectCell = ({ recordId }: { recordId: string }) => {
  const { selectedIds, toggleSelected } = useRecordTableController();

  return (
    <div className="flex h-full items-center justify-center">
      <Checkbox
        aria-label="Select row"
        checked={selectedIds.has(recordId)}
        // The row itself opens the record; selecting must not also navigate.
        onClick={(event) => event.stopPropagation()}
        onCheckedChange={() => toggleSelected(recordId)}
      />
    </div>
  );
};

const ActionsCell = ({ recordId }: { recordId: string }) => {
  const { onDelete, onOpen, onPreview } = useRecordTableController();

  return (
    <div className="flex h-full items-center justify-center">
      <RecordRowActions
        onDelete={onDelete}
        onOpen={onOpen}
        onPreview={onPreview}
        recordId={recordId}
      />
    </div>
  );
};

/**
 * Columns are generated from metadata, never declared per entity. Adding a
 * field to an object adds a column; nothing in this file changes.
 *
 * `visibleFields` comes from the active View, so column order and width are a
 * user's saved preference rather than a constant in the code — which is what
 * the legacy system's server-fixed tabs could not express.
 */
const IDENTIFIER_COLUMN_WIDTH = 300;

export const useRecordColumns = (
  visibleFields: FieldMetadata[],
  labelIdentifierFieldName: string,
) =>
  useMemo(
    () => [
      columnHelper.display({
        id: '__select',
        size: SELECT_COLUMN_WIDTH,
        cell: (info) => <SelectCell recordId={info.row.id} />,
      }),
      ...visibleFields.map((field) =>
        columnHelper.accessor((row) => row[field.name], {
          id: field.name,
          header: field.label,
          // The field that titles the record is what people scan the list by, so
          // it gets room the generic default cannot know it needs.
          size:
            field.name === labelIdentifierFieldName
              ? IDENTIFIER_COLUMN_WIDTH
              : getFieldTypeDefinition(field.type).defaultColumnWidth,
          cell: (info) => (
            <RecordTableCell
              field={field}
              isIdentifier={field.name === labelIdentifierFieldName}
              record={info.row.original}
              recordId={info.row.id}
              value={info.getValue()}
            />
          ),
        }),
      ),
      columnHelper.display({
        id: '__actions',
        size: ACTIONS_COLUMN_WIDTH,
        cell: (info) => <ActionsCell recordId={info.row.id} />,
      }),
    ],
    [visibleFields, labelIdentifierFieldName],
  );
