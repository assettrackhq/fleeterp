import { getRouteApi, Link } from '@tanstack/react-router';
import { Suspense } from 'react';
import { cn } from '@/lib/cn';
import { Skeleton } from '@/ui/data-display/skeleton';
import { MembersPanel } from '../members/MembersPanel';
import { RoleEditor } from '../roles/RoleEditor';
import { RolesPanel } from '../roles/RolesPanel';
import { GeneralSettings } from './components/GeneralSettings';
import { SecurityPanel } from './components/SecurityPanel';
import { useSettingsTabs } from './hooks/useSettingsTabs';

const route = getRouteApi('/_app/settings');

/**
 * Settings, one tab per concern and each behind its own permission: someone
 * who manages members need not be able to edit the company profile. The open
 * tab is in the URL; a tab the caller may not open falls back to the first one
 * they may.
 */
export const SettingsPage = () => {
  const search = route.useSearch();
  const tabs = useSettingsTabs();
  const active =
    tabs.find(({ tab }) => tab === search.tab)?.tab ?? tabs[0]?.tab;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          The company, the people who work in it, and what each of them may do.
        </p>
      </header>

      <nav className="border-b border-border">
        <div className="-mb-px flex items-center gap-1 overflow-x-auto">
          {tabs.map(({ tab, label }) => (
            <Link
              className={cn(
                'shrink-0 whitespace-nowrap border-b-2 px-2 py-1.5 text-sm',
                tab === active
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
              key={tab}
              search={{ tab }}
              to="/settings"
            >
              {label}
            </Link>
          ))}
        </div>
      </nav>

      <div className="max-w-4xl space-y-4 pb-6">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          {active === 'general' && <GeneralSettings />}
          {active === 'security' && <SecurityPanel />}
          {active === 'members' && <MembersPanel />}
          {active === 'roles' &&
            (search.roleId === undefined ? (
              <RolesPanel />
            ) : (
              <RoleEditor key={search.roleId} roleId={search.roleId} />
            ))}
        </Suspense>
      </div>
    </div>
  );
};
