import { useQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { orpc } from '@/lib/orpc';
import { Skeleton } from '@/ui/data-display/skeleton';
import { useSession } from '../permissions/hooks/usePermission';
import { ActivityFeedCard } from './components/ActivityFeedCard';
import { HeadlineStats } from './components/HeadlineStats';
import { InstallTrendChart } from './components/InstallTrendChart';
import { OnboardingChecklist } from './components/OnboardingChecklist';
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
  const { permissions } = useSession();
  const isTechnicianOnly =
    permissions.includes('jobForm.myJobs') &&
    permissions.includes('job-forms:read') &&
    !permissions.includes('jobForm.readAll');
  const { data, isPending } = useQuery({
    ...orpc.dashboard.get.queryOptions({ input: {} }),
    // Returning from a setup screen must recheck the real rows, not replay the
    // dashboard's previous response during the global stale-time window.
    staleTime: 0,
    enabled: !isTechnicianOnly,
  });

  if (isTechnicianOnly) return <Navigate replace to="/my-jobs" />;

  if (isPending || data === undefined) {
    return (
      <div className="space-y-4 overflow-y-auto pb-2">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton className="h-24 w-full" key={index} />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-y-auto pb-2">
      <header className="border-b border-border px-1 py-3">
        <h1 className="text-title font-semibold tracking-tight">Dashboard</h1>
        <p className="text-body text-muted-foreground">
          Where the fleet stands this morning.
        </p>
      </header>

      <HeadlineStats breakdowns={data.breakdowns} />

      <OnboardingChecklist onboarding={data.onboarding} />

      <div className="grid gap-4 lg:grid-cols-3">
        <InstallTrendChart installsByMonth={data.installsByMonth} />
        <TopCustomersCard topCustomers={data.topCustomers} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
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
