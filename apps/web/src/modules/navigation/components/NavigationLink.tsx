import type { ComponentType, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/overlay/tooltip';

/**
 * The pieces a menu row is made of, at both sidebar widths.
 *
 * The `<Link>` itself stays at the call site: wrapping it would mean re-typing
 * the router's generics by hand, and the point of `to="/$objectSlug"` is that
 * TypeScript checks the params against the route table.
 */
export const NAV_LINK_ACTIVE = {
  className: 'bg-sidebar-primary text-sidebar-primary-foreground',
};

export const navLinkClass = (options: {
  isCollapsed: boolean;
  isNested?: boolean;
}): string =>
  cn(
    // `group` is what the icon's hover animation reads: the row is the hover
    // target, not the 16px icon inside it.
    'group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-sidebar-foreground',
    'transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
    options.isCollapsed ? 'justify-center' : options.isNested && 'pl-8',
  );

/**
 * Collapsed, a row is an icon and its label moves into a tooltip — a rail of
 * unlabelled icons is a row of guesses.
 */
export const NavigationTooltip = ({
  label,
  isCollapsed,
  children,
}: {
  label: string;
  isCollapsed: boolean;
  children: ReactNode;
}) => {
  if (!isCollapsed) return children;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
};

/**
 * The label stays in the document when the rail hides it: a link whose only
 * content is an icon has no accessible name, and a tooltip is not one — it is
 * announced, at best, after the link already is.
 *
 * The icon lifts and grows a little while its row is hovered — the same
 * micro-animation FleetTAB's sidebar uses, as CSS on the row's `group` rather
 * than as hover state in React: the effect is a transform, and a transform does
 * not need a re-render. Anyone who asked their system for less motion gets the
 * end state without the travel.
 */
export const NavigationLabel = ({
  icon: Icon,
  label,
  isCollapsed,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  isCollapsed: boolean;
}) => (
  <>
    <Icon
      className={cn(
        'size-4 shrink-0 transition-transform duration-300 ease-out',
        'group-hover:-translate-y-px group-hover:scale-110',
        'motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-hover:scale-100',
      )}
    />
    <span className={cn('truncate', isCollapsed && 'sr-only')}>{label}</span>
  </>
);
