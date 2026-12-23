import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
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
import type { ActionDialogProps } from '../objectActions';

/** Posting is final, so its result and any precondition error stay in view. */
export const PostInvoiceDialog = ({
  recordId,
  onOpenChange,
}: ActionDialogProps) => {
  const queryClient = useQueryClient();
  const post = useMutation(
    orpc.sales.postInvoice.mutationOptions({
      onSuccess: (result) => {
        toast.success(`${result.recordNumber} is posted`);
        void queryClient.invalidateQueries({ queryKey: orpc.records.key() });
        onOpenChange(false);
      },
    }),
  );

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!post.isPending) onOpenChange(open);
      }}
      open
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Post this invoice?</DialogTitle>
          <DialogDescription>
            Posting freezes its lines and totals and starts its balance. Check
            the amounts before continuing.
          </DialogDescription>
        </DialogHeader>

        {post.error !== null && (
          <div className="space-y-2 rounded-lg bg-tone-danger/10 p-3 text-body text-tone-danger">
            <p role="alert">{post.error.message}</p>
            <Link
              className="font-medium underline underline-offset-2"
              to="/settings"
              search={{ tab: 'general' }}
            >
              Open company settings
            </Link>
          </div>
        )}

        <DialogFooter>
          <Button
            disabled={post.isPending}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            disabled={post.isPending}
            onClick={() => post.mutate({ invoiceId: recordId })}
            type="button"
          >
            {post.isPending ? 'Posting…' : 'Post invoice'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
