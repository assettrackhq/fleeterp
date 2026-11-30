import type { AppNotification } from '@fleeterp/contracts';
import { formatDistanceToNowStrict, parseISO } from 'date-fns';
import { XIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { NOTIFICATION_ICON } from '../utils/notificationIcon';

export type NotificationItemProps = {
  notification: AppNotification;
  onOpen: () => void;
  onDismiss: () => void;
};

export const NotificationItem = ({
  notification,
  onOpen,
  onDismiss,
}: NotificationItemProps) => {
  const Icon = NOTIFICATION_ICON[notification.kind];

  return (
    <li className="flex items-start gap-2 border-b border-border px-3 py-2 last:border-b-0 hover:bg-accent/50">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />

      <button
        className="min-w-0 flex-1 text-left"
        onClick={onOpen}
        type="button"
      >
        <p className={cn('text-sm', !notification.isRead && 'font-semibold')}>
          {notification.title}
        </p>
        {notification.body !== null && notification.body !== '' && (
          <p className="text-xs text-muted-foreground">{notification.body}</p>
        )}
        <p className="mt-0.5 text-xs text-muted-foreground">
          {formatDistanceToNowStrict(parseISO(notification.createdAt), {
            addSuffix: true,
          })}
        </p>
      </button>

      {!notification.isRead && (
        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
          <span className="sr-only">Unread</span>
        </span>
      )}

      <button
        aria-label="Clear"
        className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        onClick={onDismiss}
        type="button"
      >
        <XIcon className="size-3.5" />
      </button>
    </li>
  );
};
