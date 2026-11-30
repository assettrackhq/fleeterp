import type { EmailAccount, EmailAccountType } from '@fleeterp/contracts';
import { EMAIL_ACCOUNT_TYPE_LABELS } from '@fleeterp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import {
  type EmailAccountDraft,
  toEmailAccountDraft,
} from '../utils/emailAccountDraft';
import { EmailAccountForm } from './EmailAccountForm';

export type EmailAccountDialogProps = {
  type: EmailAccountType | null;
  account?: EmailAccount;
  onOpenChange: (open: boolean) => void;
};

const FORM_ID = 'email-account-form';

/**
 * The password input is always blank, never populated from the server — there
 * is no read shape that could populate it. Leaving it blank keeps whatever is
 * stored, which is what makes editing a port safe.
 */
export const EmailAccountDialog = ({
  type,
  account,
  onOpenChange,
}: EmailAccountDialogProps) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<EmailAccountDraft>(() =>
    toEmailAccountDraft(type ?? 'jobForm', account),
  );
  const [password, setPassword] = useState('');

  const save = useMutation(
    orpc.workspace.upsertEmailAccount.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries({
          queryKey: orpc.workspace.listEmailAccounts.key(),
        });
        toast.success('E-mail account saved');
        onOpenChange(false);
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) onOpenChange(false);
      }}
      open={type !== null}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {type === null ? '' : EMAIL_ACCOUNT_TYPE_LABELS[type]} e-mail
          </DialogTitle>
          <DialogDescription>
            The SMTP account this message type is sent from.
          </DialogDescription>
        </DialogHeader>

        <EmailAccountForm
          draft={draft}
          hasStoredPassword={account?.hasPassword === true}
          id={FORM_ID}
          onChange={(key, value) =>
            setDraft((previous) => ({ ...previous, [key]: value }))
          }
          onPasswordChange={setPassword}
          onSubmit={() =>
            save.mutate({ ...draft, ...(password === '' ? {} : { password }) })
          }
          password={password}
        />

        <DialogFooter>
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="ghost"
          >
            Cancel
          </Button>
          <Button disabled={save.isPending} form={FORM_ID} type="submit">
            {save.isPending ? 'Saving…' : 'Save account'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
