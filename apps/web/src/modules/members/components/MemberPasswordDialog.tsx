import type { Member } from '@fleeterp/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Button } from '@/ui/input/button';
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

const FORM_ID = 'member-password-form';

/** The legacy *Change Password*. Setting one signs the person out everywhere. */
export const MemberPasswordDialog = ({
  member,
  onClose,
}: {
  member: Member | null;
  onClose: () => void;
}) => {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const close = () => {
    setPassword('');
    setConfirmation('');
    onClose();
  };

  const save = useMutation(
    orpc.members.setPassword.mutationOptions({
      onSuccess: () => {
        toast.success(`Password changed for ${member?.name ?? 'the member'}`);
        close();
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  return (
    <Dialog
      onOpenChange={(isOpen) => (isOpen ? undefined : close())}
      open={member !== null}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>
            {member?.name} is signed out of every device and signs in again with
            the new one.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          id={FORM_ID}
          onSubmit={(event) => {
            event.preventDefault();

            if (member === null) return;
            if (password !== confirmation) {
              toast.error('The two passwords differ');
              return;
            }

            save.mutate({ memberId: member.id, password });
          }}
        >
          <SettingsField
            hint="At least 8 characters."
            htmlFor="new-password"
            label="New password"
          >
            <PasswordInput
              autoComplete="new-password"
              autoFocus
              id="new-password"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              value={password}
            />
          </SettingsField>
          <SettingsField
            htmlFor="new-password-again"
            label="New password again"
          >
            <PasswordInput
              autoComplete="new-password"
              id="new-password-again"
              minLength={8}
              onChange={(event) => setConfirmation(event.target.value)}
              required
              value={confirmation}
            />
          </SettingsField>
        </form>
        <DialogFooter>
          <Button onClick={close} type="button" variant="ghost">
            Cancel
          </Button>
          <Button disabled={save.isPending} form={FORM_ID} type="submit">
            {save.isPending ? 'Saving…' : 'Change password'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
