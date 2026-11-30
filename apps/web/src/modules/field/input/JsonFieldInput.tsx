import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Textarea } from '@/ui/input/textarea';
import { useFieldInputKeys } from '../hooks/useFieldInputKeys';
import type { FieldInputProps } from '../types';

export const JsonFieldInput = ({
  value,
  onChange,
  onCommit,
  onCancel,
  isReadOnly,
  autoFocus,
}: FieldInputProps) => {
  // The draft is text, not the parsed value: half-typed JSON is not valid JSON,
  // and re-serialising on every keystroke would fight the cursor.
  const [draft, setDraft] = useState(() =>
    value === null || value === undefined ? '' : JSON.stringify(value, null, 2),
  );
  const [isValid, setIsValid] = useState(true);

  const commit = () => {
    if (draft.trim() === '') {
      onChange(null);
      onCommit(null);
      return;
    }

    try {
      const parsed: unknown = JSON.parse(draft);

      onChange(parsed);
      setIsValid(true);
      onCommit(parsed);
    } catch {
      setIsValid(false);
    }
  };

  return (
    <Textarea
      autoFocus={autoFocus}
      className={cn('font-mono text-xs', !isValid && 'border-destructive')}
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
  );
};
