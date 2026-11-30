import type { Member } from '@fleeterp/contracts';
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { UserPlusIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Button } from '@/ui/input/button';
import { SettingsSection } from '@/ui/layout/settingsSection';
import { useSession } from '../permissions/hooks/usePermission';
import { MemberDialog } from './components/MemberDialog';
import { MemberPasswordDialog } from './components/MemberPasswordDialog';
import { MemberRow } from './components/MemberRow';

// `undefined` is closed, `null` is "add", a member is "edit".
type Editing = Member | null | undefined;

/**
 * Everyone in the workspace, active or not. Deactivating keeps the person and
 * their history and stops the next request they make — it is the legacy
 * *Nonactive*, per workspace rather than per account.
 */
export const MembersPanel = () => {
  const queryClient = useQueryClient();
  const session = useSession();
  // Both are warmed by the settings route's loader, so neither waits on the
  // other here.
  const { data: members } = useSuspenseQuery(
    orpc.members.list.queryOptions({ input: {} }),
  );
  const { data: roles } = useSuspenseQuery(
    orpc.roles.list.queryOptions({ input: {} }),
  );
  const [editing, setEditing] = useState<Editing>(undefined);
  const [passwordFor, setPasswordFor] = useState<Member | null>(null);
  const roleLabels = new Map(roles.map((role) => [role.key, role.label]));

  const setStatus = useMutation(
    orpc.members.setStatus.mutationOptions({
      onSuccess: (member) => {
        void queryClient.invalidateQueries({ queryKey: orpc.members.key() });
        toast.success(
          `${member.name} ${member.isActive ? 'reactivated' : 'deactivated'}`,
        );
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  return (
    <SettingsSection
      action={
        <Button onClick={() => setEditing(null)} size="sm">
          <UserPlusIcon />
          Add member
        </Button>
      }
      description="Who can sign in to this workspace, and with which roles."
      title="Members"
    >
      <div className="-mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-[36rem]">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="pb-2 pr-3 font-medium">Name</th>
              <th className="px-3 pb-2 font-medium">Roles</th>
              <th className="px-3 pb-2 font-medium">Status</th>
              <th className="pb-2 pl-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {members.map((member) => (
              <MemberRow
                isSelf={member.userId === session.user.id}
                key={member.id}
                member={member}
                onChangePassword={() => setPasswordFor(member)}
                onEdit={() => setEditing(member)}
                onSetActive={(isActive) =>
                  setStatus.mutate({ memberId: member.id, isActive })
                }
                roleLabels={roleLabels}
              />
            ))}
          </tbody>
        </table>
      </div>

      {editing !== undefined && (
        <MemberDialog
          isOpen
          // Remounted per member, so the form starts from their values.
          key={editing?.id ?? 'new'}
          member={editing}
          onOpenChange={(isOpen) => {
            if (!isOpen) setEditing(undefined);
          }}
        />
      )}
      <MemberPasswordDialog
        member={passwordFor}
        onClose={() => setPasswordFor(null)}
      />
    </SettingsSection>
  );
};
