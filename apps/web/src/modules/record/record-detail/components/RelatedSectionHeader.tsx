import type { ViewFilter } from '@fleeterp/contracts';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import { Button } from '@/ui/input/button';
import type { InverseRelation } from '../hooks/useInverseRelations';

/** The title bar every related-records section on a detail page shares. */
export const RelatedSectionHeader = ({
  relation,
  count,
  filters,
  children,
}: {
  relation: InverseRelation;
  // `undefined` while loading; a string such as "5+" when only a preview is.
  count: string | undefined;
  filters: ViewFilter[];
  children?: ReactNode;
}) => {
  const Icon = resolveLucideIcon(relation.object.icon);

  return (
    <header className="flex items-center gap-2 border-b border-border px-4 py-2.5">
      <Icon className="size-4 text-muted-foreground" />
      <h2 className="text-base font-semibold">{relation.label}</h2>
      {count !== undefined && (
        <span className="text-xs text-muted-foreground">{count}</span>
      )}
      <div className="ml-auto flex items-center gap-1">
        {children}
        <Button asChild size="sm" variant="ghost">
          <Link
            params={{ objectSlug: relation.object.namePlural }}
            search={{ filters }}
            to="/$objectSlug"
          >
            View all
          </Link>
        </Button>
      </div>
    </header>
  );
};
