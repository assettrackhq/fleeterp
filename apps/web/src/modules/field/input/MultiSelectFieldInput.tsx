import { useId } from 'react';
import { ToneBadge } from '@/ui/data-display/toneBadge';
import { Checkbox } from '@/ui/input/checkbox';
import { Label } from '@/ui/input/label';
import type { FieldInputProps } from '../types';
import { asStringArray } from '../utils/valueGuards';

export const MultiSelectFieldInput = ({
  field,
  value,
  onChange,
  isReadOnly,
}: FieldInputProps) => {
  // Radix renders a checkbox as a button, so the label has to be wired by id
  // rather than by wrapping.
  const idPrefix = useId();
  const selected = asStringArray(value);
  const options = [...(field.options ?? [])].sort(
    (a, b) => a.position - b.position,
  );

  return (
    <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
      {options.map((option) => {
        const isSelected = selected.includes(option.value);
        const id = `${idPrefix}-${option.value}`;

        return (
          <div
            className="flex items-center gap-2 rounded-sm px-1 py-1 hover:bg-accent"
            key={option.value}
          >
            <Checkbox
              checked={isSelected}
              disabled={isReadOnly}
              id={id}
              onCheckedChange={() => {
                onChange(
                  isSelected
                    ? selected.filter((item) => item !== option.value)
                    : [...selected, option.value],
                );
              }}
            />
            <Label className="cursor-pointer" htmlFor={id}>
              <ToneBadge tone={option.tone}>{option.label}</ToneBadge>
            </Label>
          </div>
        );
      })}
    </div>
  );
};
