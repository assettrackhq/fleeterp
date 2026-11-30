import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { Textarea } from '@/ui/input/textarea';
import { SettingsField } from '@/ui/layout/settingsField';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';

export type RoleCreateDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCreated: (roleId: string) => void;
};

const FORM_ID = 'role-create-form';

/** A name first; what the role grants is set in the editor it opens. */
export const RoleCreateDialog = ({
  isOpen,
  onOpenChange,
  onCreated,
}: RoleCreateDialogProps) => {
  const queryClient = useQueryClient();
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');

  const create = useMutation(
    orpc.roles.create.mutationOptions({
      onSuccess: (role) => {
        void queryClient.invalidateQueries({ queryKey: orpc.roles.key() });
        setLabel('');
        setDescription('');
        onCreated(role.id);
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  return (
    <Dialog onOpenChange={onOpenChange} open={isOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>New role</DialogTitle>
          <DialogDescription>
            It starts with no access; you grant it in the next step.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          id={FORM_ID}
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate({ label, description });
          }}
        >
          <SettingsField htmlFor="role-label" label="Name">
            <Input
              autoFocus
              id="role-label"
              onChange={(event) => setLabel(event.target.value)}
              required
              value={label}
            />
          </SettingsField>
          <SettingsField htmlFor="role-description" label="Description">
            <Textarea
              id="role-description"
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              value={description}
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
          <Button disabled={create.isPending} form={FORM_ID} type="submit">
            {create.isPending ? 'Creating…' : 'Create role'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
