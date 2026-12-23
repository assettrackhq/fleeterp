import { useId, useState } from 'react';
import { cn } from '@/lib/cn';
import { Textarea } from '@/ui/input/textarea';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';
import { parseJsonFieldDraft } from '../utils/parseJsonFieldDraft';
import { asRecord } from '../utils/valueGuards';
import { JsonChecklistInput } from './JsonChecklistInput';

export const JsonFieldInput = (props: FieldInputProps) => {
  const value = asRecord(props.value);
  if (value !== null) {
    const checklist = asRecord(value.checklist) ?? value;
    if (Object.values(checklist).some((step) => typeof step === 'boolean')) {
      return <JsonChecklistInput {...props} />;
    }
  }
  return <JsonTextarea {...props} />;
};

const JsonTextarea = ({
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => {
  const [draft, setDraft] = useState(() =>
    value == null ? '' : JSON.stringify(value, null, 2),
  );
  const [isValid, setIsValid] = useState(true);
  const errorId = useId();

  const commit = () => {
    const result = parseJsonFieldDraft(draft);

    if (!result.isValid) {
      setIsValid(false);
      return;
    }
    onChange(result.value);
    setIsValid(true);
    onCommit(result.value);
  };
  return (
    <div className="space-y-1.5">
      <Textarea
        aria-describedby={isValid ? undefined : errorId}
        aria-invalid={!isValid}
        autoFocus={autoFocus}
        className={cn(
          'font-mono text-caption',
          !isValid && 'border-destructive',
        )}
        disabled={isReadOnly}
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        rows={8}
        value={draft}
        {...useFieldInputKeys({
          onCommit: commit,
          onCancel,
          requiresModifierToCommit: true,
        })}
      />
      {!isValid && (
        <p className="text-label text-destructive" id={errorId} role="alert">
          Invalid JSON. Check the syntax and try again.
        </p>
      )}
    </div>
  );
};
