import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { cursorPaging, orpc } from '@/lib/orpc';

/**
 * The caller's feed, asked for again every minute while the app is open.
 *
 * note: polling, one small query a minute per tab; a server push (SSE on the
 * `notification` insert) is the upgrade if the minute ever matters.
 */
export const useNotificationFeed = () =>
  useInfiniteQuery({
    ...orpc.notifications.list.infiniteOptions({
      input: (cursor: string | undefined) => ({ cursor }),
      ...cursorPaging,
    }),
    refetchInterval: 60_000,
  });

/** Mark read and clear, each refreshing the feed and the bell's number. */
export const useNotificationActions = () => {
  const queryClient = useQueryClient();
  const options = {
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: orpc.notifications.key() }),
    onError: (error: Error) => toast.error(error.message),
  };

  return {
    markRead: useMutation(orpc.notifications.markRead.mutationOptions(options)),
    dismiss: useMutation(orpc.notifications.dismiss.mutationOptions(options)),
  };
};
