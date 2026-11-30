import { MenuIcon, SearchIcon } from 'lucide-react';
import { authClient } from '@/lib/authClient';
import { Button } from '@/ui/input/button';
import { useCommandMenuStore } from '../../command-menu/stores/commandMenuStore';
import { useNavigationStore } from '../stores/navigationStore';

/**
 * What the sidebar's own top row does on a screen too narrow to hold a sidebar:
 * the way back to the menu, the workspace you are in, and search — which is
 * otherwise ⌘K, and therefore unreachable without a keyboard.
 */
export const MobileTopBar = () => {
  const openDrawer = useNavigationStore((state) => state.openDrawer);
  const openCommandMenu = useCommandMenuStore((state) => state.open);
  const { data: organization } = authClient.useActiveOrganization();

  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-sidebar-border bg-sidebar px-2 py-1.5 md:hidden">
      <Button
        aria-label="Open menu"
        onClick={openDrawer}
        size="icon"
        variant="ghost"
      >
        <MenuIcon />
      </Button>

      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-sidebar-foreground">
        {organization?.name ?? 'FleetERP'}
      </p>

      <Button
        aria-label="Search"
        onClick={openCommandMenu}
        size="icon"
        variant="ghost"
      >
        <SearchIcon />
      </Button>
    </div>
  );
};
