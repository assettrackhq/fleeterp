import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Draws the bordered tile used when the state stands in for a whole list. */
  framed?: boolean;
  className?: string;
};

export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  framed = false,
  className,
}: EmptyStateProps) => (
  <div
    className={cn(
      'flex flex-col items-center justify-center gap-3 px-6 py-16 text-center',
      framed && 'rounded-lg border border-dashed border-border bg-card',
      className,
    )}
  >
    {Icon !== undefined &&
      (framed ? (
        <div className="grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-5" strokeWidth={1.5} />
        </div>
      ) : (
        <Icon className="size-8 text-muted-foreground" strokeWidth={1.5} />
      ))}
    <div className="space-y-1">
      <p className="text-body font-medium">{title}</p>
      {description !== undefined && (
        <p className="max-w-sm text-body text-muted-foreground">
          {description}
        </p>
      )}
    </div>
    {action}
  </div>
);
