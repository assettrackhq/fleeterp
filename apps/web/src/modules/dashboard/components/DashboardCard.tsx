import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';

export type DashboardCardProps = {
  title: string;
  icon: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** One panel of the dashboard: a titled box, the same box every time. */
export const DashboardCard = ({
  title,
  icon,
  action,
  className,
  children,
}: DashboardCardProps) => {
  const Icon = resolveLucideIcon(icon);

  return (
    <section
      className={cn(
        'flex flex-col overflow-hidden rounded-lg border border-border bg-card',
        className,
      )}
    >
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Icon className="size-4 text-muted-foreground" />
        <h2 className="text-label font-semibold">{title}</h2>
        <div className="ml-auto">{action}</div>
      </header>

      <div className="min-h-0 flex-1 p-4">{children}</div>
    </section>
  );
};
