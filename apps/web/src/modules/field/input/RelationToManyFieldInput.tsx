import { PlusIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { RecordPicker } from '@/modules/record-picker/RecordPicker';
import { Badge } from '@/ui/data-display/badge';
import { Button } from '@/ui/input/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/overlay/popover';
import { asRecordId, useRecordFieldValues } from '../RecordFieldValuesContext';
import type { FieldInputProps } from '../types';

type RelationChip = { id: string; label: string };

const asChips = (value: unknown): RelationChip[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is RelationChip =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.label === 'string',
      )
    : [];

export const RelationToManyFieldInput = ({
  field,
  value,
  onChange,
  onCommit,
  isReadOnly,
}: FieldInputProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const chips = asChips(value);
  const values = useRecordFieldValues();
  const targetObjectName = field.relation?.targetObjectName ?? '';
  const relationScope = field.relation?.scope ?? null;
  const scopeValue =
    relationScope === null
      ? null
      : asRecordId(values[relationScope.sourceFieldName]);
  const scope =
    relationScope === null || scopeValue === null
      ? null
      : { fieldName: relationScope.targetFieldName, value: scopeValue };

  return (
    <div className="flex min-h-control flex-wrap items-center gap-1">
      {chips.map((chip) => (
        <Badge
          className="min-w-0 max-w-full gap-1 px-2 py-1"
          key={chip.id}
          variant="outline"
        >
          <span className="truncate">{chip.label}</span>
          {!isReadOnly && (
            <button
              aria-label={`Remove ${chip.label}`}
              className="flex size-4 shrink-0 items-center justify-center rounded-sm hover:bg-muted"
              onClick={() => {
                const remaining = chips.filter((item) => item.id !== chip.id);

                onChange(remaining);
                onCommit(remaining);
              }}
              type="button"
            >
              <XIcon className="size-3" />
            </button>
          )}
        </Badge>
      ))}
      <Popover onOpenChange={setIsOpen} open={isOpen}>
        <PopoverTrigger asChild>
          <Button disabled={isReadOnly} size="icon-sm" variant="ghost">
            <PlusIcon />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(20rem,var(--radix-popover-content-available-width))] p-0">
          <RecordPicker
            objectName={targetObjectName}
            onSelect={(option) => {
              if (chips.some((chip) => chip.id === option.id)) return;

              const next = [...chips, { id: option.id, label: option.label }];

              onChange(next);
              onCommit(next);
            }}
            placeholder={`Add ${inSentence(field.label)}…`}
            scope={scope}
            selectedIds={chips.map((chip) => chip.id)}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
};
