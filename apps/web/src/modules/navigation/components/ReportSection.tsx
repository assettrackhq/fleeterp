import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { orpc } from '@/lib/orpc';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import { usePermission } from '../../permissions/hooks/usePermission';
import {
  NAV_LINK_ACTIVE,
  NavigationLabel,
  NavigationTooltip,
  navLinkClass,
} from './NavigationLink';
import { NavigationSection } from './NavigationSection';

/**
 * Reports come from the server too — a read-only join is not an object, so it
 * is not in the catalogue, but the list of them is still data rather than a
 * hardcoded menu branch.
 */
export const ReportSection = ({ isCollapsed }: { isCollapsed: boolean }) => {
  const canReadReports = usePermission('report.read');
  const { data: reports } = useQuery({
    ...orpc.reports.list.queryOptions({ input: {} }),
    enabled: canReadReports,
  });

  if (!canReadReports || reports === undefined || reports.length === 0) {
    return null;
  }

  return (
    <NavigationSection isCollapsed={isCollapsed} label="Reports">
      {reports.map((report) => (
        <NavigationTooltip
          isCollapsed={isCollapsed}
          key={report.name}
          label={report.label}
        >
          <Link
            activeProps={NAV_LINK_ACTIVE}
            className={navLinkClass({ isCollapsed })}
            params={{ reportName: report.name }}
            to="/reports/$reportName"
          >
            <NavigationLabel
              icon={resolveLucideIcon(report.icon)}
              isCollapsed={isCollapsed}
              label={report.label}
            />
          </Link>
        </NavigationTooltip>
      ))}
    </NavigationSection>
  );
};
