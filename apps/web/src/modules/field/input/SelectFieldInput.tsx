import { ToneBadge } from '@/ui/data-display/toneBadge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/input/select';
import type { FieldInputProps } from '../types';
import { asString } from '../utils/valueGuards';

// A null option has to be selectable, and Radix reserves the empty string.
const CLEAR_VALUE = '__clear__';

export const SelectFieldInput = ({
  field,
  value,
  onChange,
  onCommit,
  isReadOnly,
}: FieldInputProps) => {
  const options = [...(field.options ?? [])].sort(
    (a, b) => a.position - b.position,
  );

  return (
    <Select
      disabled={isReadOnly}
      onValueChange={(next) => {
        const selected = next === CLEAR_VALUE ? null : next;

        onChange(selected);
        onCommit(selected);
      }}
      value={asString(value) ?? undefined}
    >
      <SelectTrigger>
        <SelectValue placeholder={field.label} />
      </SelectTrigger>
      <SelectContent>
        {field.isNullable && (
          <SelectItem value={CLEAR_VALUE}>
            <span className="text-muted-foreground">Clear</span>
          </SelectItem>
        )}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <ToneBadge tone={option.tone}>{option.label}</ToneBadge>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
