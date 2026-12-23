import { useQuery } from '@tanstack/react-query';
import { orpc } from '@/lib/orpc';
import { Skeleton } from '@/ui/data-display/skeleton';
import { ActivityFeedCard } from './components/ActivityFeedCard';
import { HeadlineStats } from './components/HeadlineStats';
import { InstallTrendChart } from './components/InstallTrendChart';
import { StatusBreakdownCard } from './components/StatusBreakdownCard';
import { TopCustomersCard } from './components/TopCustomersCard';

/**
 * The one screen that is not a list.
 *
 * It is a single request: eight panels that each fetched their own numbers
 * would open with eight spinners, and the answers all come from the same four
 * tables anyway. Nothing here is a new question — every tile is a list screen
 * with a filter already applied, which is what makes it a starting point
 * rather than a second version of the truth.
 */
export const DashboardPage = () => {
  const { data, isPending } = useQuery(
    orpc.dashboard.get.queryOptions({ input: {} }),
  );

  if (isPending || data === undefined) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-3 overflow-y-auto pb-2">
      <header>
        <h1 className="text-title font-serif font-semibold tracking-tight">
          Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          Where the fleet stands this morning.
        </p>
      </header>

      <HeadlineStats breakdowns={data.breakdowns} />

      <div className="grid gap-3 lg:grid-cols-3">
        <InstallTrendChart installsByMonth={data.installsByMonth} />
        <TopCustomersCard topCustomers={data.topCustomers} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {data.breakdowns.map((breakdown) => (
          <StatusBreakdownCard
            breakdown={breakdown}
            key={breakdown.objectName}
          />
        ))}
      </div>

      <ActivityFeedCard recentActivity={data.recentActivity} />
    </div>
  );
};
