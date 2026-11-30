import type { AppNotification } from '@fleeterp/contracts';
import { useNavigate } from '@tanstack/react-router';
import { BellIcon } from 'lucide-react';
import { Skeleton } from '@/ui/data-display/skeleton';
import { EmptyState } from '@/ui/feedback/emptyState';
import { Button } from '@/ui/input/button';
import {
  useNotificationActions,
  useNotificationFeed,
} from '../hooks/useNotificationFeed';
import { NotificationItem } from './NotificationItem';

/**
 * The feed inside the bell. Opening a notification reads it and goes to what
 * it is about — the record, or the list when it is about several.
 */
export const NotificationFeed = ({ onOpened }: { onOpened: () => void }) => {
  const navigate = useNavigate();
  const { data, isPending, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useNotificationFeed();
  const { markRead, dismiss } = useNotificationActions();
  const items = data?.pages.flatMap((page) => page.items) ?? [];
  const unreadCount = data?.pages[0]?.unreadCount ?? 0;

  const open = (notification: AppNotification) => {
    if (!notification.isRead) markRead.mutate({ ids: [notification.id] });

    const { link } = notification;

    if (link !== null) {
      void (link.recordId === null
        ? navigate({
            to: '/$objectSlug',
            params: { objectSlug: link.objectName },
          })
        : navigate({
            to: '/$objectSlug/$recordId',
            params: { objectSlug: link.objectName, recordId: link.recordId },
          }));
    }

    onOpened();
  };

  return (
    <div className="flex max-h-[28rem] flex-col">
      <header className="flex items-center gap-1 border-b border-border py-1 pl-3 pr-1">
        <h2 className="flex-1 text-sm font-semibold">Notifications</h2>
        <Button
          disabled={unreadCount === 0 || markRead.isPending}
          onClick={() => markRead.mutate({})}
          size="sm"
          variant="ghost"
        >
          Mark all read
        </Button>
        <Button
          disabled={items.length === 0 || dismiss.isPending}
          onClick={() => dismiss.mutate({})}
          size="sm"
          variant="ghost"
        >
          Clear all
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isPending && (
          <div className="space-y-2 p-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}

        {!isPending && items.length === 0 && (
          <EmptyState
            className="py-10"
            icon={BellIcon}
            title="Nothing new"
            description="Completed job forms, the nightly billing run and e-mails that could not be sent show up here."
          />
        )}

        <ul>
          {items.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onDismiss={() => dismiss.mutate({ ids: [notification.id] })}
              onOpen={() => open(notification)}
            />
          ))}
        </ul>

        {hasNextPage && (
          <Button
            className="w-full"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
            size="sm"
            variant="ghost"
          >
            {isFetchingNextPage ? 'Loading…' : 'Load more'}
          </Button>
        )}
      </div>
    </div>
  );
};
