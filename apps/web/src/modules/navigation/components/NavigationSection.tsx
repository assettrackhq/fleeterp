import type { ReactNode } from 'react';

/**
 * A titled block of links. Collapsed to the rail there is no room for a title,
 * so the heading becomes a rule — the grouping survives, the words do not.
 */
export const NavigationSection = ({
  label,
  isCollapsed,
  children,
}: {
  label: string;
  isCollapsed: boolean;
  children: ReactNode;
}) => (
  <div className="space-y-0.5">
    {isCollapsed ? (
      <div className="mx-2 my-2 border-t border-sidebar-border" />
    ) : (
      <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
    )}

    {children}
  </div>
);
