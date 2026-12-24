import { CheckIcon, XIcon } from 'lucide-react';
import type { FieldDisplayProps } from '../types';
import { humanizeKey } from '../utils/humanizeKey';
import { asFlatRecord, asRecord } from '../utils/valueGuards';
import { EmptyFieldDisplay } from './EmptyFieldDisplay';

/**
 * A flat object — the job form's vehicle checklist is the case in the data —
 * reads as labelled items, a yes/no one as a tick or a cross. Anything nested
 * falls back to the raw JSON, which is at least exact.
 */
export const JsonFieldDisplay = ({ field, value }: FieldDisplayProps) => {
  if (value === null || value === undefined) return <EmptyFieldDisplay />;

  const record = asRecord(value);
  // Job assignments belong to the dedicated control, not the legacy checklist.
  const displayValue =
    record === null || asRecord(record.checklist) === null
      ? value
      : record.checklist;
  if (displayValue !== value)
    return <JsonFieldDisplay field={field} value={displayValue} />;

  const flat = asFlatRecord(displayValue);

  if (flat === null) {
    return (
      <span className="truncate font-mono text-caption text-muted-foreground">
        {JSON.stringify(value)}
      </span>
    );
  }

  const entries = Object.entries(flat);

  if (entries.length === 0) return <EmptyFieldDisplay />;

  return (
    <span className="flex min-w-0 flex-wrap gap-1">
      {entries.map(([key, item]) => (
        <span
          className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 px-1.5 py-0.5 text-caption"
          key={key}
        >
          {typeof item === 'boolean' ? (
            item ? (
              <CheckIcon aria-label="Yes" className="size-3 text-tone-active" />
            ) : (
              <XIcon aria-label="No" className="size-3 text-tone-danger" />
            )
          ) : null}
          <span className={item === false ? 'text-muted-foreground' : ''}>
            {humanizeKey(key)}
          </span>
          {typeof item === 'boolean' || item === null ? null : (
            <span className="text-muted-foreground">{String(item)}</span>
          )}
        </span>
      ))}
    </span>
  );
};
