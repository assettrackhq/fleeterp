import type { EmailAccountType } from '@fleeterp/contracts';
import {
  EMAIL_ACCOUNT_TYPE_LABELS,
  EMAIL_ACCOUNT_TYPES,
} from '@fleeterp/contracts';
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { LockIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { orpc } from '@/lib/orpc';
import { Badge } from '@/ui/data-display/badge';
import { Button } from '@/ui/input/button';
import { SettingsSection } from '@/ui/layout/settingsSection';
import { EmailAccountDialog } from './EmailAccountDialog';

/**
 * Seven accounts, one per message type. What is not here is the point: no row
 * shows a password, because no API shape carries one.
 */
export const EmailAccountsPanel = () => {
  const queryClient = useQueryClient();
  const { data: accounts } = useSuspenseQuery(
    orpc.workspace.listEmailAccounts.queryOptions({ input: {} }),
  );
  const [editing, setEditing] = useState<EmailAccountType | null>(null);

  const remove = useMutation(
    orpc.workspace.removeEmailAccount.mutationOptions({
      onSuccess: () => {
        void queryClient.invalidateQueries({
          queryKey: orpc.workspace.listEmailAccounts.key(),
        });
        toast.success('E-mail account removed');
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  const byType = new Map(accounts.map((account) => [account.type, account]));
  const editingAccount = editing === null ? undefined : byType.get(editing);

  return (
    <SettingsSection
      description="One outbound SMTP account per message type. Passwords are stored encrypted and are never read back."
      title="Outbound e-mail"
    >
      <ul className="-m-4 divide-y divide-border sm:-m-5">
        {EMAIL_ACCOUNT_TYPES.map((type) => {
          const account = byType.get(type);

          return (
            <li
              className="flex min-h-row flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:flex-nowrap sm:px-5"
              key={type}
            >
              <div className="min-w-0 flex-1 basis-40">
                <p className="text-label font-medium">
                  {EMAIL_ACCOUNT_TYPE_LABELS[type]}
                </p>
                <p className="truncate text-label text-muted-foreground">
                  {account === undefined
                    ? 'Not configured'
                    : `${account.email} · ${account.host}:${account.port} · ${account.encryption.toUpperCase()}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {account?.hasPassword === true && (
                  <Badge variant="outline">
                    <LockIcon className="size-3" />
                    Password set
                  </Badge>
                )}

                {account !== undefined && (
                  <Button
                    disabled={remove.isPending}
                    onClick={() => remove.mutate({ type })}
                    size="sm"
                    variant="ghost"
                  >
                    Remove
                  </Button>
                )}

                <Button
                  onClick={() => setEditing(type)}
                  size="sm"
                  variant="outline"
                >
                  {account === undefined ? 'Configure' : 'Edit'}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      {editing !== null && (
        <EmailAccountDialog
          account={editingAccount}
          // Remounting per type is what keeps the draft and the blank password
          // input from surviving into the next account.
          key={editing}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          type={editing}
        />
      )}
    </SettingsSection>
  );
};
