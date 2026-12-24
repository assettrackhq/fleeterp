import { useId } from 'react';
import { asRecord } from '@/modules/field/utils/valueGuards';
import { Checkbox } from '@/ui/input/checkbox';
import { updateJsonChecklist } from '../utils/jsonChecklist';

type Props = {
  value: unknown;
  isReadOnly: boolean;
  onChange: (value: unknown) => void;
  onCommit: (value: unknown) => void;
  onCancel: () => void;
  autoFocus?: boolean;
};
const formatStep = (key: string) =>
  key.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2');

/** Stored checklist steps are edited as touch-sized controls, never as JSON. */
export const JsonChecklistInput = ({
  value,
  isReadOnly,
  onChange,
  onCommit,
  onCancel,
  autoFocus,
}: Props) => {
  const idPrefix = useId();
  const raw = asRecord(value);
  const checklist = raw === null ? {} : (asRecord(raw.checklist) ?? raw);
  const shouldUseChecklist =
    (raw !== null && asRecord(raw.checklist) !== null) ||
    Object.values(raw === null ? {} : raw).some(
      (entry) => typeof entry === 'boolean',
    );
  const steps = Object.entries(checklist).filter(
    (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
  );
  if (!shouldUseChecklist || steps.length === 0) return null;
  return (
    <fieldset
      className="space-y-1 min-w-0"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel();
      }}
    >
      {steps.map(([key, checked], index) => (
        <label
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-left text-base sm:text-sm hover:bg-muted"
          htmlFor={`${idPrefix}-${key}`}
          key={key}
        >
          <Checkbox
            aria-label={formatStep(key)}
            autoFocus={autoFocus === true && index === 0}
            checked={checked}
            className="size-5"
            disabled={isReadOnly}
            id={`${idPrefix}-${key}`}
            onCheckedChange={(next) => {
              const nextValue = updateJsonChecklist(value, key, next === true);
              onChange(nextValue);
              onCommit(nextValue);
            }}
          />
          <span className="capitalize">{formatStep(key)}</span>
        </label>
      ))}
    </fieldset>
  );
};
