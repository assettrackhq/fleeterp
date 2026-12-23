import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronRightIcon, PlusIcon, ShieldCheckIcon } from 'lucide-react';
import { useState } from 'react';
import { orpc } from '@/lib/orpc';
import { Badge } from '@/ui/data-display/badge';
import { EmptyState } from '@/ui/feedback/emptyState';
import { Button } from '@/ui/input/button';
import { SettingsSection } from '@/ui/layout/settingsSection';
import { RoleCreateDialog } from './components/RoleCreateDialog';

/**
 * Every role in the workspace and how many people hold it. A row opens the
 * role's editor; the editor's address is the list's plus the role's id, so it
 * can be linked to and survives a reload.
 */
export const RolesPanel = () => {
  const navigate = useNavigate();
  const { data: roles } = useSuspenseQuery(
    orpc.roles.list.queryOptions({ input: {} }),
  );
  const [isCreating, setIsCreating] = useState(false);

  return (
    <SettingsSection
      action={
        <Button onClick={() => setIsCreating(true)} size="sm">
          <PlusIcon />
          New role
        </Button>
      }
      description="What each role may see and do. A member can hold several roles; they add up."
      title="Roles"
    >
      {roles.length === 0 ? (
        <EmptyState
          description="Create a role to group the permissions members need."
          icon={ShieldCheckIcon}
          title="No roles yet"
        />
      ) : (
        <ul className="-m-4 divide-y divide-border sm:-m-5">
          {roles.map((role) => (
            <li key={role.id}>
              <Link
                className="group flex min-h-row items-center gap-3 px-4 py-2.5 text-label transition-colors hover:bg-muted sm:px-5"
                search={{ tab: 'roles', roleId: role.id }}
                to="/settings"
              >
                <ShieldCheckIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 basis-40">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {role.label}
                    {!role.isEditable && (
                      <Badge variant="muted">Built in</Badge>
                    )}
                  </span>
                  {role.description !== null && (
                    <span className="block truncate text-caption text-muted-foreground">
                      {role.description}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                  {role.memberCount === 1
                    ? '1 member'
                    : `${role.memberCount} members`}
                </span>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <RoleCreateDialog
        isOpen={isCreating}
        onCreated={(roleId) => {
          setIsCreating(false);
          void navigate({ to: '/settings', search: { tab: 'roles', roleId } });
        }}
        onOpenChange={setIsCreating}
      />
    </SettingsSection>
  );
};
