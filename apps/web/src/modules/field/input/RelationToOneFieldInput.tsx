import { ChevronsUpDownIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { RecordPicker } from '@/modules/record-picker/RecordPicker';
import { Button } from '@/ui/input/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/overlay/popover';
import { asRecordId, useRecordFieldValues } from '../RecordFieldValuesContext';
import type { FieldInputProps } from '../types';
import { asRelationChip, type RelationChip } from '../utils/valueGuards';

/**
 * Emits the id, because the id is what a relation's value *is*
 * (`FIELD_VALUE_SCHEMAS.RELATION_TO_ONE`). It reads either shape: a record
 * arrives with its relations already resolved to `{ id, label }` chips.
 *
 * The label of a row the user just picked is kept here rather than pushed into
 * the value — a filter or an export carrying a display string would be carrying
 * something every consumer then has to strip.
 */
export const RelationToOneFieldInput = ({
  field,
  value,
  onChange,
  onCommit,
  isReadOnly,
}: FieldInputProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [picked, setPicked] = useState<RelationChip | null>(null);
  const values = useRecordFieldValues();
  const chip =
    asRelationChip(value) ??
    (picked !== null && picked.id === value ? picked : null);
  const targetObjectName = field.relation?.targetObjectName ?? '';
  const relationScope = field.relation?.scope ?? null;
  const scopeValue =
    relationScope === null
      ? null
      : asRecordId(values[relationScope.sourceFieldName]);
  // A scope whose source has no value yet offers everything: forcing the user
  // to pick a customer before they can see any division would be right, but
  // silently showing an empty list would not be.
  const scope =
    relationScope === null || scopeValue === null
      ? null
      : { fieldName: relationScope.targetFieldName, value: scopeValue };

  return (
    <Popover onOpenChange={setIsOpen} open={isOpen}>
      <div className="flex items-center gap-1">
        <PopoverTrigger asChild>
          <Button
            className="flex-1 justify-between font-normal"
            disabled={isReadOnly}
            variant="outline"
          >
            <span className="truncate">
              {chip?.label ?? (
                <span className="text-muted-foreground">{`Select ${inSentence(field.label)}`}</span>
              )}
            </span>
            <ChevronsUpDownIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>
        {chip !== null && field.isNullable && !isReadOnly && (
          <Button
            aria-label="Clear"
            onClick={() => {
              setPicked(null);
              onChange(null);
              onCommit(null);
            }}
            size="icon-sm"
            variant="ghost"
          >
            <XIcon />
          </Button>
        )}
      </div>
      <PopoverContent className="w-[min(20rem,var(--radix-popover-content-available-width))] p-0">
        <RecordPicker
          objectName={targetObjectName}
          onSelect={(option) => {
            setPicked({ id: option.id, label: option.label });
            onChange(option.id);
            setIsOpen(false);
            onCommit(option.id);
          }}
          scope={scope}
          selectedIds={chip === null ? [] : [chip.id]}
        />
      </PopoverContent>
    </Popover>
  );
};
