import type { FieldMetadata } from '@fleeterp/contracts';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { RecordFieldValuesProvider } from '@/modules/field/RecordFieldValuesContext';
import { getFieldTypeDefinition } from '@/modules/field/registry';
import { ALIGN_CLASS } from './alignment';
import { useRecordTableController } from './hooks/useRecordTableController';

export type RecordTableCellProps = {
  field: FieldMetadata;
  recordId: string;
  value: unknown;
  isIdentifier: boolean;
  // The whole row, so a scoped picker opened in this cell can see the customer
  // the record already points at.
  record: Record<string, unknown>;
};

/**
 * Every cell in every table for every object goes through here. It does not
 * know what a customer is — it looks the field type up in the registry and
 * renders whatever that type's Display, or Input while the cell is being
 * edited, is.
 */
export const RecordTableCell = ({
  field,
  recordId,
  value,
  isIdentifier,
  record,
}: RecordTableCellProps) => {
  const { Display, Input, align, supportsInlineEdit } = getFieldTypeDefinition(
    field.type,
  );
  const controller = useRecordTableController();
  const [draft, setDraft] = useState<unknown>(value);

  const isEditable =
    controller.canEdit &&
    supportsInlineEdit &&
    !field.isReadOnly &&
    !field.isSystem;

  const isEditing =
    controller.editingCell?.recordId === recordId &&
    controller.editingCell.fieldName === field.name;

  if (isEditing) {
    return (
      <div className="flex h-full w-full items-center px-1">
        <RecordFieldValuesProvider values={record}>
          <Input
            autoFocus
            field={field}
            isReadOnly={false}
            onCancel={controller.cancelEditing}
            onChange={setDraft}
            onCommit={(committed) =>
              controller.commitEditing(
                { recordId, fieldName: field.name },
                committed === undefined ? draft : committed,
              )
            }
            value={draft}
          />
        </RecordFieldValuesProvider>
      </div>
    );
  }

  const startEditing = () => {
    setDraft(value);
    controller.startEditing({ recordId, fieldName: field.name });
  };

  if (!isEditable) {
    return (
      <div
        className={cn(
          'flex h-full w-full items-center overflow-hidden px-3 text-label',
          ALIGN_CLASS[align],
          isIdentifier && 'font-medium',
        )}
      >
        <Display field={field} value={value} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex h-full w-full cursor-text items-center overflow-hidden px-3 text-label',
        ALIGN_CLASS[align],
      )}
      // A single click opens the record, so editing in place is the second one —
      // and Enter does it from the keyboard, which is how data entry is done.
      onDoubleClick={(event) => {
        event.stopPropagation();
        startEditing();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return;

        event.preventDefault();
        event.stopPropagation();
        startEditing();
      }}
      // Not a <button>: a cell may render a link (email, phone, URL) and an
      // anchor may not nest inside a button.
      role="button"
      tabIndex={0}
    >
      <Display field={field} value={value} />
    </div>
  );
};
