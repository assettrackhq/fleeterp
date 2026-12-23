import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { authClient } from '@/lib/authClient';
import { sessionQueryOptions } from '@/modules/permissions/hooks/usePermission';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { Label } from '@/ui/input/label';
import { PasswordInput } from '@/ui/input/passwordInput';

type Enrollment = { totpURI: string; backupCodes: string[] };

type TwoFactorSetupProps = { required?: boolean };

/** Enroll TOTP, prove the authenticator works, then show its recovery codes. */
export const TwoFactorSetup = ({ required = false }: TwoFactorSetupProps) => {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<'password' | 'verify' | 'backup'>(
    'password',
  );
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [enrollment, setEnrollment] = useState<Enrollment>();
  const [isSaving, setIsSaving] = useState(false);

  const requestEnrollment = async () => {
    setIsSaving(true);
    const { data, error } = await authClient.twoFactor.enable({
      password,
      issuer: 'FleetERP',
    });
    setIsSaving(false);

    if (error !== null) {
      toast.error(error.message ?? 'Could not start two-factor setup');
      return;
    }

    if (data.method !== 'totp') {
      toast.error(
        'This account is not using authenticator-based two-factor authentication',
      );
      return;
    }

    setEnrollment({ totpURI: data.totpURI, backupCodes: data.backupCodes });
    setPassword('');
    setStep('verify');
  };

  const verifyEnrollment = async () => {
    setIsSaving(true);
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    setIsSaving(false);

    if (error !== null) {
      toast.error(error.message ?? 'That code did not work');
      return;
    }

    await queryClient.invalidateQueries({
      queryKey: sessionQueryOptions().queryKey,
    });
    setStep('backup');
  };

  if (step === 'backup' && enrollment !== undefined) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Two-factor authentication is on. Save these one-time recovery codes
          somewhere safe; they will not be shown again.
        </p>
        <pre className="overflow-x-auto rounded-md bg-muted p-4 text-sm">
          {enrollment.backupCodes.join('\n')}
        </pre>
        <Button
          onClick={() => {
            void navigator.clipboard.writeText(
              enrollment.backupCodes.join('\n'),
            );
            toast.success('Recovery codes copied');
          }}
          type="button"
          variant="outline"
        >
          Copy recovery codes
        </Button>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void (step === 'password' ? requestEnrollment() : verifyEnrollment());
      }}
    >
      {required && step === 'password' && (
        <p className="rounded-md bg-muted p-3 text-sm">
          Your administrator role requires two-factor authentication before you
          can use FleetERP.
        </p>
      )}
      {step === 'password' ? (
        <div className="space-y-1.5">
          <Label htmlFor="two-factor-password">Password</Label>
          <PasswordInput
            autoComplete="current-password"
            id="two-factor-password"
            onChange={(event) => setPassword(event.target.value)}
            required
            value={password}
          />
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="two-factor-uri">Authenticator setup key</Label>
            <Input
              className="font-mono text-xs"
              id="two-factor-uri"
              readOnly
              value={enrollment?.totpURI ?? ''}
            />
            <p className="text-xs text-muted-foreground">
              Add this otpauth key to your authenticator, then enter its code.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="two-factor-code">Authentication code</Label>
            <Input
              autoComplete="one-time-code"
              id="two-factor-code"
              inputMode="numeric"
              onChange={(event) => setCode(event.target.value)}
              pattern="[0-9]{6}"
              required
              value={code}
            />
          </div>
        </>
      )}
      <Button disabled={isSaving} type="submit">
        {isSaving
          ? 'Working…'
          : step === 'password'
            ? 'Set up two-factor authentication'
            : 'Verify and turn on'}
      </Button>
    </form>
  );
};
