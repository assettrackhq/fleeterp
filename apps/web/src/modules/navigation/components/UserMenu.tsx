import { Link, useNavigate } from '@tanstack/react-router';
import { LogOutIcon, SettingsIcon, UserIcon } from 'lucide-react';
import { authClient } from '@/lib/authClient';
import { cn } from '@/lib/cn';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/ui/overlay/dropdownMenu';
import {
  usePermission,
  useSession,
} from '../../permissions/hooks/usePermission';
import { nextTheme, themeMeta } from '../../theme/themes';
import { useThemeStore } from '../../theme/useThemeStore';
import { nameInitials } from '../utils/nameInitials';

/**
 * Everything that is about the person or the workspace rather than the work:
 * the profile, the theme, and the way out. Settings left the sidebar because a
 * company profile and a lookup catalogue are opened a few times a year.
 */
export const UserMenu = ({ isCollapsed }: { isCollapsed: boolean }) => {
  const session = useSession();
  const canReadWorkspace = usePermission('workspace.read');
  const navigate = useNavigate();
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggle);
  // Three modes behind one item, so it names where it goes, not where it is.
  const next = themeMeta(nextTheme(theme));
  const NextThemeIcon = next.icon;

  const initials = nameInitials(session.user.name);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-sidebar-accent',
          isCollapsed && 'justify-center px-0',
        )}
      >
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
          {initials === '' ? <UserIcon className="size-3" /> : initials}
        </span>
        <span className={cn('min-w-0 flex-1', isCollapsed && 'sr-only')}>
          <span className="block truncate text-sm">{session.user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {session.user.email}
          </span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56" side="top">
        <DropdownMenuLabel>{session.user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {canReadWorkspace && (
          <>
            <DropdownMenuItem asChild>
              <Link to="/settings">
                <SettingsIcon className="size-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={toggleTheme}>
          <NextThemeIcon className="size-4" />
          {next.label} mode
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() =>
            void authClient
              .signOut()
              .then(() => navigate({ to: '/login', search: {} }))
          }
        >
          <LogOutIcon className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
