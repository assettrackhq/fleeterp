import { Textarea } from '@/ui/input/textarea';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';
import { asString } from '../utils/valueGuards';

export const LongTextFieldInput = ({
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => (
  <Textarea
    autoFocus={autoFocus}
    disabled={isReadOnly}
    onBlur={onCommit}
    onChange={(event) => onChange(event.target.value)}
    rows={4}
    value={asString(value) ?? ''}
    {...useFieldInputKeys({
      onCommit,
      onCancel,
      requiresModifierToCommit: true,
    })}
  />
);
