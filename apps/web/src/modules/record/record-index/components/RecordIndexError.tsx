import type { ErrorComponentProps } from '@tanstack/react-router';
import { TriangleAlertIcon } from 'lucide-react';
import { EmptyState } from '@/ui/feedback/emptyState';
import { Button } from '@/ui/input/button';

/**
 * A failed list query is a page-level problem, not an application-level one.
 * Without this the nearest boundary is the shell's, which replaces the whole
 * screen — navigation included — for what is usually one bad filter.
 */
export const RecordIndexError = ({ error, reset }: ErrorComponentProps) => (
  <EmptyState
    action={
      <Button onClick={reset} size="sm" variant="outline">
        Try again
      </Button>
    }
    className="h-full"
    description={error instanceof Error ? error.message : 'Unexpected error'}
    framed
    icon={TriangleAlertIcon}
    title="This list could not be loaded"
  />
);
