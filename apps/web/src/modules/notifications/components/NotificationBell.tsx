import { BellIcon } from 'lucide-react';
import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/overlay/popover';
import { useNotificationFeed } from '../hooks/useNotificationFeed';
import { NotificationFeed } from './NotificationFeed';

export type NotificationBellProps = {
  isCollapsed: boolean;
  // After a notification is opened: on a phone the drawer it sits in closes.
  onOpened: () => void;
};

/** The legacy header bell, with the unread count on it. */
export const NotificationBell = ({
  isCollapsed,
  onOpened,
}: NotificationBellProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const { data } = useNotificationFeed();
  const unreadCount = data?.pages[0]?.unreadCount ?? 0;

  return (
    <Popover onOpenChange={setIsOpen} open={isOpen}>
      <PopoverTrigger asChild>
        <button
          aria-label={
            unreadCount > 0
              ? `Notifications, ${unreadCount} unread`
              : 'Notifications'
          }
          className="relative rounded-md p-1 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          type="button"
        >
          <BellIcon className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-80 p-0"
        side={isCollapsed ? 'right' : 'bottom'}
      >
        <NotificationFeed
          onOpened={() => {
            setIsOpen(false);
            onOpened();
          }}
        />
      </PopoverContent>
    </Popover>
  );
};
