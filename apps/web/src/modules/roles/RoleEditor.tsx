import { ALL_CAPABILITIES, RECORD_ACTIONS } from '@fleeterp/contracts';
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeftIcon, ShieldCheckIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { EmptyState } from '@/ui/feedback/emptyState';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { Textarea } from '@/ui/input/textarea';
import { SettingsField } from '@/ui/layout/settingsField';
import { SettingsSection } from '@/ui/layout/settingsSection';
import { useObjectCatalogue } from '../object-metadata/hooks/useObjectCatalogue';
import { CapabilityList } from './components/CapabilityList';
import { ObjectPermissionMatrix } from './components/ObjectPermissionMatrix';
import { RoleDeleteButton } from './components/RoleDeleteButton';
import { type RoleDraft, toDraft, toUpdate } from './utils/roleDraft';

// What a full-access role is shown as: its stored lists are empty, because it
// does not need them.
const ALL_ACCESS: RoleDraft = {
  label: '',
  description: null,
  permissions: ALL_CAPABILITIES,
  recordActions: [...RECORD_ACTIONS],
  overrides: {},
};

/**
 * One role: its name, what it may do to each object's records, and which verbs
 * it holds. Saved as a whole — the matrix is a draft until Save, so half a
 * change never reaches the people holding the role.
 */
export const RoleEditor = ({ roleId }: { roleId: string }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const objects = useObjectCatalogue();
  const { data: roles } = useSuspenseQuery(
    orpc.roles.list.queryOptions({ input: {} }),
  );
  const role = roles.find((candidate) => candidate.id === roleId);
  const [draft, setDraft] = useState(() =>
    role === undefined ? undefined : toDraft(role),
  );
  const [isDirty, setIsDirty] = useState(false);

  const save = useMutation(
    orpc.roles.update.mutationOptions({
      onSuccess: (saved) => {
        void queryClient.invalidateQueries({ queryKey: orpc.roles.key() });
        // What a role grants is folded into every holder's session.
        void queryClient.invalidateQueries({ queryKey: orpc.session.key() });
        setDraft(toDraft(saved));
        setIsDirty(false);
        toast.success(`${saved.label} saved`);
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  const backToList = () =>
    navigate({ to: '/settings', search: { tab: 'roles' } });

  if (role === undefined || draft === undefined) {
    return (
      <EmptyState
        action={
          <Button asChild size="sm" variant="outline">
            <Link search={{ tab: 'roles' }} to="/settings">
              <ArrowLeftIcon />
              Back to roles
            </Link>
          </Button>
        }
        description="This role no longer exists. Return to the list to choose another."
        framed
        icon={ShieldCheckIcon}
        title="Role not found"
      />
    );
  }

  const isReadOnly = !role.isEditable;
  const change = (next: RoleDraft) => {
    setDraft(next);
    setIsDirty(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant="ghost">
          <Link search={{ tab: 'roles' }} to="/settings">
            <ArrowLeftIcon />
            Roles
          </Link>
        </Button>
        <h2 className="min-w-0 flex-1 basis-40 truncate text-title font-semibold">
          {role.label}
        </h2>
        {!isReadOnly && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <RoleDeleteButton onDeleted={backToList} role={role} />
            <Button
              disabled={!isDirty || save.isPending}
              onClick={() => save.mutate(toUpdate(role.id, draft))}
            >
              {save.isPending ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        )}
      </div>

      {isReadOnly && (
        <p className="rounded-lg border border-border bg-muted px-4 py-3 text-body text-muted-foreground">
          {role.label} is built in: it holds every permission on every object,
          including ones added later, and cannot be edited.
        </p>
      )}

      {!isReadOnly && (
        <SettingsSection
          description="What people see on the Members screen."
          title="Details"
        >
          <div className="grid gap-4">
            <SettingsField htmlFor="role-label" label="Name">
              <Input
                id="role-label"
                onChange={(event) =>
                  change({ ...draft, label: event.target.value })
                }
                value={draft.label}
              />
            </SettingsField>
            <SettingsField htmlFor="role-description" label="Description">
              <Textarea
                id="role-description"
                onChange={(event) =>
                  change({ ...draft, description: event.target.value })
                }
                rows={2}
                value={draft.description ?? ''}
              />
            </SettingsField>
          </div>
        </SettingsSection>
      )}

      <SettingsSection
        description="What this role may do to the records of each object. The first row is the default; a ticked box below it that differs makes the object custom."
        title="Record access"
      >
        <ObjectPermissionMatrix
          draft={role.hasFullAccess ? ALL_ACCESS : draft}
          isReadOnly={isReadOnly}
          objects={objects}
          onChange={change}
        />
      </SettingsSection>

      <SettingsSection
        description="Actions that are more than an edit: each moves money, stock or someone else's work."
        title="Capabilities"
      >
        <CapabilityList
          draft={role.hasFullAccess ? ALL_ACCESS : draft}
          isReadOnly={isReadOnly}
          onChange={change}
        />
      </SettingsSection>
    </div>
  );
};
