import { getRouteApi, Link } from '@tanstack/react-router';
import { Suspense } from 'react';
import { cn } from '@/lib/cn';
import { SettingsSectionSkeleton } from '@/ui/layout/settingsSectionSkeleton';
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
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto pb-6">
      <header className="space-y-1">
        <h1 className="text-title font-semibold">Settings</h1>
        <p className="text-body text-muted-foreground">
          The company, the people who work in it, and what each of them may do.
        </p>
      </header>

      <nav className="border-b border-border">
        <div className="-mb-px flex items-center gap-1 overflow-x-auto">
          {tabs.map(({ tab, label }) => (
            <Link
              className={cn(
                'flex h-row shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-label transition-colors',
                tab === active
                  ? 'border-accent text-foreground'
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

      <div className="w-full max-w-4xl space-y-4">
        <Suspense fallback={<SettingsSectionSkeleton />}>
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
