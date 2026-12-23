import type { Dashboard } from '@fleeterp/contracts';
import { DashboardCard } from './DashboardCard';

const monthLabel = (month: string): string =>
  new Date(`${month}-01T00:00:00Z`).toLocaleString('en', {
    month: 'short',
    timeZone: 'UTC',
  });

/**
 * Installations per month for the last year.
 *
 * Twelve bars and an axis do not need a charting library — the whole thing is
 * a flex row of divs whose heights are a percentage, which also means it
 * inherits the theme instead of being told about it. A month with no work
 * keeps a hairline so the gap is visible as a gap rather than as missing data.
 */
export const InstallTrendChart = ({
  installsByMonth,
}: {
  installsByMonth: Dashboard['installsByMonth'];
}) => {
  const peak = Math.max(...installsByMonth.map((entry) => entry.count), 1);
  const total = installsByMonth.reduce((sum, entry) => sum + entry.count, 0);

  return (
    <DashboardCard
      action={
        <span className="text-caption text-muted-foreground">
          {total} in 12 months
        </span>
      }
      className="lg:col-span-2"
      icon="TrendingUp"
      title="Installations"
    >
      <div className="flex h-40 items-end gap-1.5">
        {installsByMonth.map((entry) => (
          <div
            className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
            key={entry.month}
          >
            <span className="text-caption tabular-nums text-muted-foreground opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              {entry.count}
            </span>
            <span
              aria-hidden
              className="w-full rounded-t-sm bg-accent/50 transition-colors group-hover:bg-accent"
              style={{
                height: `max(2px, ${String((entry.count / peak) * 100)}%)`,
              }}
            />
            <span className="text-micro text-muted-foreground">
              {monthLabel(entry.month)}
            </span>
            <span className="sr-only">
              {entry.count} in {entry.month}
            </span>
          </div>
        ))}
      </div>
    </DashboardCard>
  );
};
