import { Input } from '@/ui/input/input';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';
import { asString } from '../utils/valueGuards';

/**
 * Native date inputs, deliberately: they bring the platform's own picker,
 * locale, keyboard and mobile behaviour. A calendar library gets added when a
 * requirement appears that the native control cannot meet — a range, say — not
 * before.
 */
export const DateFieldInput = ({
  field,
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => {
  const isDateTime = field.type === 'DATE_TIME';
  const iso = asString(value);

  return (
    <Input
      autoFocus={autoFocus}
      className="tabular-nums"
      disabled={isReadOnly}
      onBlur={onCommit}
      onChange={(event) => {
        const next = event.target.value;

        if (next === '') {
          onChange(null);
          return;
        }

        // datetime-local has no zone; the wire format is always UTC ISO.
        onChange(isDateTime ? new Date(next).toISOString() : next);
      }}
      type={isDateTime ? 'datetime-local' : 'date'}
      value={
        iso === null ? '' : isDateTime ? iso.slice(0, 16) : iso.slice(0, 10)
      }
      {...useFieldInputKeys({ onCommit, onCancel })}
    />
  );
};
