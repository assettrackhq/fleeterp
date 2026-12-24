import type { FieldMetadata } from '@fleeterp/contracts';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { getFieldTypeDefinition } from '@/modules/field/registry';

export type RecordDetailFieldProps = {
  field: FieldMetadata;
  value: unknown;
  canEdit: boolean;
  onCommit: (value: unknown) => void;
};

/**
 * One field on a detail page. Click to edit, Enter to commit, Escape to revert —
 * the same three keys the table cells use, because they render the same Input.
 */
export const RecordDetailField = ({
  field,
  value,
  canEdit,
  onCommit,
}: RecordDetailFieldProps) => {
  const { Display, Input, supportsInlineEdit, rendersInPlace } =
    getFieldTypeDefinition(field.type);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<unknown>(value);

  const isWritable = canEdit && !field.isReadOnly && !field.isSystem;
  const isEditable = isWritable && supportsInlineEdit;

  // Attachments are shown by their own Input, always: there is nothing to
  // toggle into, and the list is what the field looks like either way.
  if (rendersInPlace) {
    return (
      <div className="min-w-0 space-y-1">
        <dt className="text-caption font-medium text-muted-foreground">
          {field.label}
        </dt>
        <dd className="min-h-control text-body">
          <Input
            autoFocus={false}
            field={field}
            isReadOnly={!isWritable}
            onCancel={() => undefined}
            // These Inputs hand over a whole value and commit it in the same
            // breath, so there is no intermediate draft for the page to hold.
            onChange={() => undefined}
            onCommit={(committed) => onCommit(committed)}
            value={value}
          />
        </dd>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-caption font-medium text-muted-foreground">
        {field.label}
      </dt>
      <dd className="min-h-8 text-body">
        {isEditing ? (
          <Input
            autoFocus
            field={field}
            isReadOnly={false}
            onCancel={() => {
              setDraft(value);
              setIsEditing(false);
            }}
            onChange={setDraft}
            onCommit={(committed) => {
              setIsEditing(false);
              onCommit(committed === undefined ? draft : committed);
            }}
            value={draft}
          />
        ) : (
          <button
            className={cn(
              'flex min-h-control w-full items-center rounded-md px-2 py-1 text-left transition-colors',
              isEditable ? 'hover:bg-muted' : 'cursor-default text-foreground',
            )}
            disabled={!isEditable}
            onClick={() => {
              setDraft(value);
              setIsEditing(true);
            }}
            type="button"
          >
            <Display field={field} value={value} />
          </button>
        )}
      </dd>
    </div>
  );
};
