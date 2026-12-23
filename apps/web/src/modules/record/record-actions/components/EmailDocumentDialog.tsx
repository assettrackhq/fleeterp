import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { Label } from '@/ui/input/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/overlay/dialog';
import type { ActionDialogProps } from '../objectActions';

const FORM_ID = 'email-document-form';

/**
 * Sends the printed document. The address is optional: left empty, it goes
 * to the customer's own e-mail, and the server says so if there is none.
 */
export const EmailDocumentDialog = ({
  objectName,
  recordId,
  onOpenChange,
}: ActionDialogProps) => {
  const [to, setTo] = useState('');

  const send = useMutation(
    orpc.print.email.mutationOptions({
      onSuccess: (result) => {
        toast.success(`${result.recordNumber} is on its way to ${result.to}`);
        onOpenChange(false);
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  return (
    <Dialog onOpenChange={onOpenChange} open>
      <DialogContent className="flex flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-3 pr-14">
          <DialogTitle>E-mail the document</DialogTitle>
          <DialogDescription>
            The PDF is attached and sent from the workspace's account for this
            kind of document.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-1.5 px-4 py-4"
          id={FORM_ID}
          onSubmit={(event) => {
            event.preventDefault();
            send.mutate({
              objectName,
              recordId,
              to: to.trim() === '' ? null : to.trim(),
            });
          }}
        >
          <Label htmlFor="email-document-to">To</Label>
          <Input
            id="email-document-to"
            onChange={(event) => setTo(event.target.value)}
            placeholder="The customer's address on file"
            type="email"
            value={to}
          />
        </form>

        <DialogFooter className="shrink-0 border-t border-border px-4 py-3">
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="ghost"
          >
            Cancel
          </Button>
          <Button disabled={send.isPending} form={FORM_ID} type="submit">
            {send.isPending ? 'Sending…' : 'Send'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
