import { QueryClient } from '@tanstack/react-query';

// A refusal is an answer, not a fault: asking again cannot change who the
// caller is or what they hold.
const REFUSALS = new Set(['UNAUTHORIZED', 'FORBIDDEN']);

const isRefusal = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  typeof error.code === 'string' &&
  REFUSALS.has(error.code);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Record data changes from other users' actions; a short stale window
      // keeps lists fresh without a refetch on every focus change.
      staleTime: 30_000,
      retry: (failureCount, error) => failureCount < 2 && !isRefusal(error),
    },
  },
});
