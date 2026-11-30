import type { ObjectMetadata } from '@fleeterp/contracts';
import { Link, useLocation } from '@tanstack/react-router';
import { ChevronRightIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/ui/layout/collapsible';
import { useNavigationStore } from '../stores/navigationStore';
import {
  NAV_LINK_ACTIVE,
  NavigationLabel,
  NavigationTooltip,
  navLinkClass,
} from './NavigationLink';

/**
 * A collapsible node: one line in the sidebar until someone opens it.
 *
 * It starts open when the screen you are on is inside it — closing the group
 * you are standing in would hide where you are. After that the state is the
 * user's and it is remembered.
 *
 * On the rail there is no label to collapse into, so the children render flat.
 */
export const MenuGroupNode = ({
  label,
  objects,
  isCollapsed,
}: {
  label: string;
  objects: ObjectMetadata[];
  isCollapsed: boolean;
}) => {
  const { pathname } = useLocation();
  const openGroups = useNavigationStore((state) => state.openGroups);
  const setGroupOpen = useNavigationStore((state) => state.setGroupOpen);

  const holdsCurrentScreen = objects.some((object) =>
    pathname.startsWith(`/${object.namePlural}`),
  );
  const isOpen = openGroups[label] ?? holdsCurrentScreen;

  const children = objects.map((object) => (
    <NavigationTooltip
      isCollapsed={isCollapsed}
      key={object.id}
      label={object.labelPlural}
    >
      <Link
        activeProps={NAV_LINK_ACTIVE}
        className={navLinkClass({ isCollapsed, isNested: true })}
        params={{ objectSlug: object.namePlural }}
        to="/$objectSlug"
      >
        <NavigationLabel
          icon={resolveLucideIcon(object.icon)}
          isCollapsed={isCollapsed}
          label={object.labelPlural}
        />
      </Link>
    </NavigationTooltip>
  ));

  if (isCollapsed) return children;

  return (
    <Collapsible
      className="space-y-0.5"
      onOpenChange={(open) => setGroupOpen(label, open)}
      open={isOpen}
    >
      <CollapsibleTrigger
        className={cn(
          'group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-sidebar-foreground',
          'transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          holdsCurrentScreen && !isOpen && 'text-sidebar-accent-foreground',
        )}
      >
        <ChevronRightIcon
          className={cn(
            'size-4 shrink-0 transition-transform duration-200 ease-out',
            'motion-reduce:transition-none',
            isOpen && 'rotate-90',
          )}
        />
        <span className="truncate">{label}</span>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="space-y-0.5">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
};
