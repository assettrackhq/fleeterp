import type { JobFormAssignInput } from '@fleeterp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Button } from '@/ui/input/button';
import { Checkbox } from '@/ui/input/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';

export type JobFormAssignmentDialogProps = {
  open: boolean;
  onClose: () => void;
  recordId: string;
  assigneeIds: readonly string[];
};

export function JobFormAssignmentDialog({
  open,
  onClose,
  recordId,
  assigneeIds,
}: JobFormAssignmentDialogProps) {
  const [selected, setSelected] = useState<string[]>([...assigneeIds]);
  const queryClient = useQueryClient();
  const members = useQuery(
    orpc.jobForm.memberOptions.queryOptions({ input: {} }),
  );
  const mutation = useMutation({
    mutationFn: (value: JobFormAssignInput) => orpc.jobForm.assign.call(value),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: orpc.records.key() });
      toast.success('Assignments saved');
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      open={open}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign technicians</DialogTitle>
          <DialogDescription>
            Newly assigned members are notified. Existing technician names stay
            visible.
          </DialogDescription>
        </DialogHeader>
        <div
          aria-busy={members.isPending}
          className="divide-y divide-border overflow-hidden rounded-md border border-border"
        >
          {members.data?.map((member) => (
            <label
              className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-body hover:bg-muted"
              htmlFor={`assignee-${member.memberId}`}
              key={member.memberId}
            >
              <Checkbox
                aria-label={`Assign ${member.name}`}
                checked={selected.includes(member.memberId)}
                id={`assignee-${member.memberId}`}
                onCheckedChange={(checked) =>
                  setSelected((ids) =>
                    checked === true
                      ? [...new Set([...ids, member.memberId])]
                      : ids.filter((id) => id !== member.memberId),
                  )
                }
              />
              <span>{member.name}</span>
            </label>
          ))}
          {members.isPending ? (
            <p className="p-3 text-label text-muted-foreground">
              Loading members…
            </p>
          ) : null}
          {members.error ? (
            <p className="p-3 text-label text-tone-danger" role="alert">
              Members could not be loaded.
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button onClick={onClose} variant="outline">
            Cancel
          </Button>
          <Button
            disabled={
              mutation.isPending || members.isPending || members.isError
            }
            onClick={() =>
              mutation.mutate({ jobFormId: recordId, memberIds: selected })
            }
          >
            {mutation.isPending ? 'Saving…' : 'Save assignments'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
