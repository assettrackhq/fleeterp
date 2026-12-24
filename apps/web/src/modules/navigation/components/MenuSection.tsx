import type { ObjectMetadata } from '@fleeterp/contracts';
import { Link } from '@tanstack/react-router';
import { resolveLucideIcon } from '@/ui/data-display/lucideIcon';
import { useSession } from '../../permissions/hooks/usePermission';
import { groupMenuEntries } from '../utils/groupMenuEntries';
import { MenuGroupNode } from './MenuGroupNode';
import {
  NAV_LINK_ACTIVE,
  NavigationLabel,
  NavigationTooltip,
  navLinkClass,
} from './NavigationLink';
import { NavigationSection } from './NavigationSection';

export const MenuSection = ({
  label,
  objects,
  isCollapsed,
}: {
  label: string;
  objects: ObjectMetadata[];
  isCollapsed: boolean;
}) => {
  const { permissions } = useSession();
  if (
    objects.length === 0 &&
    !(label === 'Records' && permissions.includes('jobForm.myJobs'))
  ) {
    return null;
  }

  return (
    <NavigationSection isCollapsed={isCollapsed} label={label}>
      {groupMenuEntries(objects).map((entry) =>
        entry.kind === 'group' ? (
          <MenuGroupNode
            isCollapsed={isCollapsed}
            key={entry.label}
            label={entry.label}
            objects={entry.objects}
          />
        ) : (
          <NavigationTooltip
            isCollapsed={isCollapsed}
            key={entry.object.id}
            label={entry.object.labelPlural}
          >
            <Link
              activeProps={NAV_LINK_ACTIVE}
              className={navLinkClass({ isCollapsed })}
              params={{ objectSlug: entry.object.namePlural }}
              to="/$objectSlug"
            >
              <NavigationLabel
                icon={resolveLucideIcon(entry.object.icon)}
                isCollapsed={isCollapsed}
                label={entry.object.labelPlural}
              />
            </Link>
          </NavigationTooltip>
        ),
      )}
      {label === 'Records' && permissions.includes('jobForm.myJobs') ? (
        <NavigationTooltip isCollapsed={isCollapsed} label="My jobs">
          <Link
            activeProps={NAV_LINK_ACTIVE}
            className={navLinkClass({ isCollapsed })}
            to="/my-jobs"
          >
            <NavigationLabel
              icon={resolveLucideIcon('ClipboardCheck')}
              isCollapsed={isCollapsed}
              label="My jobs"
            />
          </Link>
        </NavigationTooltip>
      ) : null}
    </NavigationSection>
  );
};
