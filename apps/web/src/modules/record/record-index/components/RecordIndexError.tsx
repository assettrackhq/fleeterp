import type { ErrorComponentProps } from '@tanstack/react-router';
import { TriangleAlertIcon } from 'lucide-react';
import { EmptyState } from '@/ui/feedback/emptyState';

/**
 * A failed list query is a page-level problem, not an application-level one.
 * Without this the nearest boundary is the shell's, which replaces the whole
 * screen — navigation included — for what is usually one bad filter.
 */
export const RecordIndexError = ({ error, reset }: ErrorComponentProps) => (
  <EmptyState
    action={
      <button
        className="text-sm text-primary hover:underline"
        onClick={reset}
        type="button"
      >
        Try again
      </button>
    }
    className="h-full"
    description={error instanceof Error ? error.message : 'Unexpected error'}
    icon={TriangleAlertIcon}
    title="This list could not be loaded"
  />
);
