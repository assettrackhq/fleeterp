import { Input } from '@/ui/input/input';
import { useFieldFormat } from '../FieldFormatContext';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';
import { asCurrency } from '../utils/valueGuards';

export const CurrencyFieldInput = ({
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => {
  const { currencyCode: workspaceCurrency } = useFieldFormat();
  const money = asCurrency(value);
  // A stored value keeps the currency it was made with; a new one takes the
  // workspace's. Empty until the company chooses one, so nothing defaults to
  // a country.
  const currencyCode = money?.currencyCode ?? workspaceCurrency;
  const isMissingCurrency = currencyCode === '';

  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 font-mono text-caption text-muted-foreground">
        {currencyCode === '' ? '—' : currencyCode}
      </span>
      <Input
        autoFocus={autoFocus}
        className="text-right tabular-nums"
        disabled={isReadOnly || isMissingCurrency}
        placeholder={isMissingCurrency ? 'Set company currency' : undefined}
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
