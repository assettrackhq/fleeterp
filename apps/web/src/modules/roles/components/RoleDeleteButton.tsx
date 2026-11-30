import type { Role } from '@fleeterp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { TrashIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Button } from '@/ui/input/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';

/**
 * Deleting is offered only for a role nobody holds — the server refuses the
 * rest, and a button that can only fail is worse than an explanation.
 */
export const RoleDeleteButton = ({
  role,
  onDeleted,
}: {
  role: Role;
  onDeleted: () => void;
}) => {
  const queryClient = useQueryClient();
  const [isConfirming, setIsConfirming] = useState(false);

  const remove = useMutation(
    orpc.roles.remove.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: orpc.roles.key() });
        toast.success(`${role.label} deleted`);
        onDeleted();
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  if (role.memberCount > 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Held by {role.memberCount} member(s) — reassign them to delete it.
      </p>
    );
  }

  return (
    <>
      <Button
        onClick={() => setIsConfirming(true)}
        size="sm"
        type="button"
        variant="ghost"
      >
        <TrashIcon />
        Delete role
      </Button>
      <Dialog onOpenChange={setIsConfirming} open={isConfirming}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {role.label}?</DialogTitle>
            <DialogDescription>
              Nobody holds it, so no one loses access.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              onClick={() => setIsConfirming(false)}
              type="button"
              variant="ghost"
            >
              Cancel
            </Button>
            <Button
              disabled={remove.isPending}
              onClick={() => remove.mutate({ roleId: role.id })}
              type="button"
              variant="destructive"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
