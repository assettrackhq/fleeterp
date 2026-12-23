import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { authClient } from '@/lib/authClient';
import { TwoFactorSetup } from '@/modules/auth/components/TwoFactorSetup';
import {
  sessionQueryOptions,
  usePermission,
  useSession,
} from '@/modules/permissions/hooks/usePermission';
import { Button } from '@/ui/input/button';
import { Label } from '@/ui/input/label';
import { PasswordInput } from '@/ui/input/passwordInput';
import { SettingsSection } from '@/ui/layout/settingsSection';

export const SecurityPanel = () => {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const canManageCredentials = usePermission('workspace.manageCredentials');
  const canManageRoles = usePermission('workspace.manageRoles');
  const isAdministrator = canManageCredentials || canManageRoles;
  const [password, setPassword] = useState('');
  const [isDisabling, setIsDisabling] = useState(false);

  const disable = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsDisabling(true);
    const { error } = await authClient.twoFactor.disable({ password });
    setIsDisabling(false);
    if (error !== null) {
      toast.error(
        error.message ?? 'Could not turn off two-factor authentication',
      );
      return;
    }
    setPassword('');
    await queryClient.invalidateQueries({
      queryKey: sessionQueryOptions().queryKey,
    });
    toast.success('Two-factor authentication turned off');
  };

  return (
    <SettingsSection
      description="Protect your account with a time-based code from an authenticator app."
      title="Two-factor authentication"
    >
      {user.twoFactorEnabled === true ? (
        <div className="space-y-4">
          <p className="text-body text-muted-foreground">
            Enabled. Your recovery codes were shown when you set it up.
          </p>
          {!isAdministrator && (
            <form className="max-w-sm space-y-4" onSubmit={disable}>
              <div className="space-y-2">
                <Label htmlFor="two-factor-disable-password">
                  Confirm your password to turn off two-factor authentication
                </Label>
                <PasswordInput
                  id="two-factor-disable-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  value={password}
                />
              </div>
              <Button
                disabled={isDisabling || !password}
                type="submit"
                variant="destructive"
              >
                {isDisabling
                  ? 'Turning off…'
                  : 'Turn off two-factor authentication'}
              </Button>
            </form>
          )}
        </div>
      ) : (
        <TwoFactorSetup />
      )}
    </SettingsSection>
  );
};
