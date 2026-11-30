import { useSuspenseQuery } from '@tanstack/react-query';
import { orpc } from '@/lib/orpc';

export const sessionQueryOptions = () =>
  orpc.session.get.queryOptions({ input: {}, staleTime: 5 * 60_000 });

export const useSession = () => useSuspenseQuery(sessionQueryOptions()).data;

/**
 * Hides what the user cannot do. This is a courtesy, not a control — the server
 * checks the same permission on the procedure, and that check is the one that
 * matters.
 */
export const usePermission = (permission: string): boolean =>
  useSession().permissions.includes(permission);
