import type { Dashboard } from '@fleeterp/contracts';
import { Link } from '@tanstack/react-router';
import { DashboardCard } from './DashboardCard';

/**
 * Who the fleet belongs to. Five rows, because the question this answers is
 * "who would we notice losing", not "how is every customer doing".
 */
export const TopCustomersCard = ({
  topCustomers,
}: {
  topCustomers: Dashboard['topCustomers'];
}) => {
  const largest = topCustomers[0]?.assetCount ?? 1;

  return (
    <DashboardCard icon="Building2" title="Largest fleets">
      {topCustomers.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No assets are assigned to a customer yet
        </p>
      ) : (
        <ul className="space-y-2.5">
          {topCustomers.map((customer) => (
            <li key={customer.id}>
              <Link
                className="group block"
                params={{
                  objectSlug: 'customers',
                  recordId: customer.id,
                }}
                to="/$objectSlug/$recordId"
              >
                <div className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm group-hover:text-primary">
                    {customer.name}
                  </span>
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                    {customer.assetCount}
                  </span>
                </div>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary/60"
                    style={{
                      width: `${String((customer.assetCount / largest) * 100)}%`,
                    }}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
};
