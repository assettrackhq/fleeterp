import { Input } from '@/ui/input/input';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';
import { asCurrency } from '../utils/valueGuards';

// PNG kina. Until a workspace currency setting exists this is the only one in
// use.
const DEFAULT_CURRENCY_CODE = 'PGK';

export const CurrencyFieldInput = ({
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => {
  const money = asCurrency(value);
  const currencyCode = money?.currencyCode ?? DEFAULT_CURRENCY_CODE;

  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 font-mono text-caption text-muted-foreground">
        {currencyCode}
      </span>
      <Input
        autoFocus={autoFocus}
        className="text-right tabular-nums"
        disabled={isReadOnly}
        onBlur={onCommit}
        onChange={(event) => {
          const next = event.target.value;

          if (next === '') {
            onChange(null);
            return;
          }

          // The input edits major units; storage is always integer micros.
          onChange({
            amountMicros: Math.round(Number(next) * 1_000_000),
            currencyCode,
          });
        }}
        step="0.01"
        type="number"
        value={money === null ? '' : money.amountMicros / 1_000_000}
        {...useFieldInputKeys({ onCommit, onCancel })}
      />
    </div>
  );
};
