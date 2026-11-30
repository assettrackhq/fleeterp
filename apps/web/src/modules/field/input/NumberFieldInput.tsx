import { Input } from '@/ui/input/input';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';
import { asNumber } from '../utils/valueGuards';

export const NumberFieldInput = ({
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => (
  <Input
    autoFocus={autoFocus}
    className="text-right tabular-nums"
    disabled={isReadOnly}
    onBlur={onCommit}
    onChange={(event) => {
      const next = event.target.value;
      // An empty box means "no value", not zero.
      onChange(next === '' ? null : Number(next));
    }}
    type="number"
    value={asNumber(value) ?? ''}
    {...useFieldInputKeys({ onCommit, onCancel })}
  />
);
