import type { ObjectBreakdown } from '@fleeterp/contracts';
import { Link } from '@tanstack/react-router';
import { ToneBadge } from '@/ui/data-display/toneBadge';
import { DashboardCard } from './DashboardCard';

const percentOf = (count: number, total: number): number =>
  total === 0 ? 0 : Math.round((count / total) * 100);

/**
 * One population, split by status. The bar is the share of the whole, so the
 * shape of the fleet is readable without reading the numbers — and every row
 * is the list screen filtered to exactly that status.
 */
export const StatusBreakdownCard = ({
  breakdown,
}: {
  breakdown: ObjectBreakdown;
}) => (
  <DashboardCard
    action={
      <span className="text-caption text-muted-foreground tabular-nums">
        {breakdown.total}
      </span>
    }
    icon={breakdown.icon}
    title={breakdown.label}
  >
    <ul className="space-y-3">
      {breakdown.statuses.map((status) => (
        <li key={status.value}>
          <Link
            className="group flex items-center gap-2"
            params={{ objectSlug: breakdown.objectName }}
            search={{
              filters: [
                {
                  id: `dashboard-${breakdown.objectName}-${status.value}`,
                  fieldName: 'status',
                  operator: 'isAnyOf' as const,
                  value: [status.value],
                },
              ],
            }}
            to="/$objectSlug"
          >
            <ToneBadge
              className="w-24 shrink-0 justify-center"
              tone={status.tone}
            >
              {status.label}
            </ToneBadge>

            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full bg-accent/60 transition-[width] duration-500 group-hover:bg-accent"
                style={{
                  width: `${percentOf(status.count, breakdown.total)}%`,
                }}
              />
            </span>

            <span className="min-w-12 w-12 shrink-0 text-right text-body tabular-nums">
              {status.count}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </DashboardCard>
);
