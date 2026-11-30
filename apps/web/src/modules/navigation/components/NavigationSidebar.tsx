import { Link } from '@tanstack/react-router';
import {
  LayoutDashboardIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';
import { authClient } from '@/lib/authClient';
import { cn } from '@/lib/cn';
import { COMPACT_QUERY, useMediaQuery } from '@/lib/useMediaQuery';
import { useCommandMenuStore } from '../../command-menu/stores/commandMenuStore';
import { NotificationBell } from '../../notifications/components/NotificationBell';
import { useReadableObjects } from '../../permissions/hooks/useReadableObjects';
import { useNavigationStore } from '../stores/navigationStore';
import { nameInitials } from '../utils/nameInitials';
import { MenuSection } from './MenuSection';
import {
  NAV_LINK_ACTIVE,
  NavigationLabel,
  NavigationTooltip,
  navLinkClass,
} from './NavigationLink';
import { ReportSection } from './ReportSection';
import { UserMenu } from './UserMenu';

/**
 * Menu entries come from the object catalogue, not from a hardcoded list. The
 * legacy sidebar is a fixed tree in the frontend, which is why a module can
 * exist in the route table and be invisible in the menu.
 *
 * Note that hiding an entry is presentation only. The route itself is guarded
 * server-side — filtering a menu is not authorisation.
 */

/**
 * The sidebar carries the screens someone opens all day, and nothing else.
 * `menuGroup` decides where an object surfaces: `records` here, `masterData` in
 * Settings — a lookup catalogue is edited a handful of times a year, so it
 * would cost a permanent row in the menu to save a rare click.
 *
 * On a phone the same menu is a drawer over the screen. The rail is a desktop
 * preference and is ignored there: a drawer you deliberately opened has room
 * for its labels, and nobody taps a 56px strip of icons on purpose.
 */
export const NavigationSidebar = () => {
  const objects = useReadableObjects();
  const openCommandMenu = useCommandMenuStore((state) => state.open);
  const { data: organization } = authClient.useActiveOrganization();
  const isCompact = useMediaQuery(COMPACT_QUERY);
  const isDrawerOpen = useNavigationStore((state) => state.isDrawerOpen);
  const closeDrawer = useNavigationStore((state) => state.closeDrawer);
  const toggleCollapsed = useNavigationStore((state) => state.toggleCollapsed);
  const isCollapsed =
    useNavigationStore((state) => state.isCollapsed) && !isCompact;

  return (
    <>
      {isDrawerOpen && (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-foreground/40 md:hidden"
          onClick={closeDrawer}
          type="button"
        />
      )}

      <nav
        className={cn(
          'flex h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar',
          // The rail is a width change and the drawer a transform, so animate
          // those two properties: the rows inside keep their own transitions
          // and nothing else is invited along.
          'transition-[width,transform] duration-200 ease-out motion-reduce:transition-none',
          // Below md the sidebar is over the screen rather than beside it.
          'max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-72',
          isDrawerOpen ? 'max-md:translate-x-0' : 'max-md:-translate-x-full',
          isCollapsed ? 'md:w-14' : 'md:w-60',
        )}
      >
        <div
          className={cn(
            'flex items-center gap-2 px-3 py-3',
            isCollapsed && 'flex-col px-0',
          )}
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
            {nameInitials(organization?.name ?? 'FleetERP')}
          </span>

          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-sidebar-foreground">
                {organization?.name ?? 'FleetERP'}
              </p>
              <p className="text-xs text-muted-foreground">Fleet operations</p>
            </div>
          )}

          <NotificationBell isCollapsed={isCollapsed} onOpened={closeDrawer} />

          {/* Two buttons rather than one that means two things: on a phone this
              corner dismisses the drawer, on a desktop it narrows the column. */}
          <button
            aria-label="Close menu"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:hidden"
            onClick={closeDrawer}
            type="button"
          >
            <XIcon className="size-4" />
          </button>

          <NavigationTooltip isCollapsed={isCollapsed} label="Expand sidebar">
            <button
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden rounded-md p-1 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground md:block"
              onClick={toggleCollapsed}
              type="button"
            >
              {isCollapsed ? (
                <PanelLeftOpenIcon className="size-4" />
              ) : (
                <PanelLeftCloseIcon className="size-4" />
              )}
            </button>
          </NavigationTooltip>
        </div>

        <NavigationTooltip isCollapsed={isCollapsed} label="Search (⌘K)">
          <button
            className={cn(
              'mx-2 mb-2 flex items-center gap-2 rounded-md border border-sidebar-border px-2 py-1.5 text-sm text-muted-foreground',
              'transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              isCollapsed && 'justify-center px-0',
            )}
            onClick={() => {
              closeDrawer();
              openCommandMenu();
            }}
            type="button"
          >
            <SearchIcon className="size-4 shrink-0" />
            <span className={cn('flex-1 text-left', isCollapsed && 'sr-only')}>
              Search
            </span>
            {!isCollapsed && (
              <kbd className="hidden rounded border border-sidebar-border px-1 text-xs md:inline">
                ⌘K
              </kbd>
            )}
          </button>
        </NavigationTooltip>

        <div className="flex-1 space-y-3 overflow-y-auto px-2">
          <MenuSection
            isCollapsed={isCollapsed}
            label="Records"
            objects={objects.filter(
              (object) => object.showInMenu && object.menuGroup === 'records',
            )}
          />

          <ReportSection isCollapsed={isCollapsed} />

          {/* Last, deliberately: the dashboard is where a morning starts, not
              where the day is spent. Everything above it is a screen somebody
              works in. */}
          <div className="border-t border-sidebar-border pt-2">
            <NavigationTooltip isCollapsed={isCollapsed} label="Dashboard">
              <Link
                activeProps={NAV_LINK_ACTIVE}
                className={navLinkClass({ isCollapsed })}
                to="/dashboard"
              >
                <NavigationLabel
                  icon={LayoutDashboardIcon}
                  isCollapsed={isCollapsed}
                  label="Dashboard"
                />
              </Link>
            </NavigationTooltip>
          </div>
        </div>

        <div className="border-t border-sidebar-border p-2">
          <UserMenu isCollapsed={isCollapsed} />
        </div>
      </nav>
    </>
  );
};
