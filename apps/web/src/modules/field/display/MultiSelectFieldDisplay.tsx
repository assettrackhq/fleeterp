import { ToneBadge } from '@/ui/data-display/toneBadge';
import type { FieldDisplayProps } from '../types';
import { asStringArray } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

export const MultiSelectFieldDisplay = ({
  field,
  value,
}: FieldDisplayProps) => {
  const selected = asStringArray(value);
  const options = (field.options ?? []).filter((option) =>
    selected.includes(option.value),
  );

  if (options.length === 0) return <EmptyFieldDisplay />;

  return (
    <span className="flex gap-1 overflow-hidden">
      {options.map((option) => (
        <ToneBadge key={option.value} tone={option.tone}>
          {option.label}
        </ToneBadge>
      ))}
    </span>
  );
};
