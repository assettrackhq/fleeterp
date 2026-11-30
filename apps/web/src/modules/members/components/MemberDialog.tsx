import type { Member } from '@fleeterp/contracts';
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { PasswordInput } from '@/ui/input/passwordInput';
import { SettingsField } from '@/ui/layout/settingsField';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';
import { RoleChecklist } from './RoleChecklist';

export type MemberDialogProps = {
  /** The member being edited, or null to add one. */
  member: Member | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

const FORM_ID = 'member-form';

/**
 * The legacy *Create User* form — name, e-mail, role, password twice — and its
 * *Edit*, which leaves the e-mail and the password alone: the address is how
 * the person signs in, and a password has its own dialog.
 */
export const MemberDialog = ({
  member,
  isOpen,
  onOpenChange,
}: MemberDialogProps) => {
  const queryClient = useQueryClient();
  const { data: roles } = useSuspenseQuery(
    orpc.roles.list.queryOptions({ input: {} }),
  );
  const [name, setName] = useState(member?.name ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [roleKeys, setRoleKeys] = useState(member?.roleKeys ?? []);

  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: orpc.members.key() });
    void queryClient.invalidateQueries({ queryKey: orpc.roles.key() });
    toast.success(member === null ? `${name} added` : `${name} saved`);
    onOpenChange(false);
  };
  const onError = (error: Error) => toast.error(error.message);

  const create = useMutation(
    orpc.members.create.mutationOptions({ onSuccess, onError }),
  );
  const update = useMutation(
    orpc.members.update.mutationOptions({ onSuccess, onError }),
  );
  const isPending = create.isPending || update.isPending;

  const submit = () => {
    if (member !== null) {
      update.mutate({ memberId: member.id, name, roleKeys });
    } else if (password !== confirmation) {
      toast.error('The two passwords differ');
    } else {
      create.mutate({ name, email, password, roleKeys });
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange} open={isOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {member === null ? 'Add member' : `Edit ${member.name}`}
          </DialogTitle>
          <DialogDescription>
            {member === null
              ? 'They sign in with this e-mail and password; give them the password yourself.'
              : member.email}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          id={FORM_ID}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <SettingsField htmlFor="member-name" label="Name">
            <Input
              autoFocus
              id="member-name"
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </SettingsField>
          {member === null && (
            <>
              <SettingsField htmlFor="member-email" label="E-mail">
                <Input
                  id="member-email"
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </SettingsField>
              <div className="grid gap-4 sm:grid-cols-2">
                <SettingsField
                  hint="At least 8 characters."
                  htmlFor="member-password"
                  label="Password"
                >
                  <PasswordInput
                    autoComplete="new-password"
                    id="member-password"
                    minLength={8}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    value={password}
                  />
                </SettingsField>
                <SettingsField
                  htmlFor="member-confirmation"
                  label="Password again"
                >
                  <PasswordInput
                    autoComplete="new-password"
                    id="member-confirmation"
                    minLength={8}
                    onChange={(event) => setConfirmation(event.target.value)}
                    required
                    value={confirmation}
                  />
                </SettingsField>
              </div>
            </>
          )}
          <SettingsField htmlFor="member-roles" label="Roles">
            <RoleChecklist
              onChange={setRoleKeys}
              roles={roles}
              value={roleKeys}
            />
          </SettingsField>
        </form>
        <DialogFooter>
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="ghost"
          >
            Cancel
          </Button>
          <Button
            disabled={isPending || roleKeys.length === 0}
            form={FORM_ID}
            type="submit"
          >
            {isPending ? 'Saving…' : member === null ? 'Add member' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
