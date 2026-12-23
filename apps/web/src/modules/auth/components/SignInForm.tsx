import { useNavigate } from '@tanstack/react-router';
import { ArrowRightIcon, LoaderCircleIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { authClient, signInDefaults } from '@/lib/authClient';
import { Button } from '@/ui/input/button';
import { Input } from '@/ui/input/input';
import { Label } from '@/ui/input/label';
import { PasswordInput } from '@/ui/input/passwordInput';

/**
 * Email and password, because accounts are made by an administrator: there is
 * no sign-up, no reset link and no third-party button to put beside it.
 *
 * The rhythm is the one every other form in the application uses — a `Label`
 * over its control with `space-y-1.5`, fields `space-y-4` apart — so the first
 * screen someone sees is laid out like the ones behind it. Only the height is
 * the exception: `lg` controls, a size up from the tables, because this form is
 * alone on the page rather than packed into a row.
 */
export const SignInForm = ({ redirect }: { redirect: string | undefined }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState(signInDefaults.email);
  const [password, setPassword] = useState(signInDefaults.password);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);

  const verifyCode = async () => {
    setIsSubmitting(true);
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    setIsSubmitting(false);

    if (error !== null) {
      toast.error(error.message ?? 'That authentication code did not work');
      return;
    }

    void navigate({ to: redirect ?? '/' });
  };

  const signIn = async () => {
    setIsSubmitting(true);

    const { data, error } = await authClient.signIn.email({ email, password });

    setIsSubmitting(false);

    if (error !== null) {
      if (error.status !== 429) {
        // Never distinguish "no such user" from "wrong password" in the message.
        toast.error('Those credentials did not work');
      } else {
        toast.error('Too many sign-in attempts. Try again later.');
      }
      return;
    }

    if ('twoFactorRedirect' in data && data.twoFactorRedirect === true) {
      setNeedsCode(true);
      return;
    }

    void navigate({ to: redirect ?? '/' });
  };

  if (needsCode) {
    return (
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void verifyCode();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="sign-in-code">Authentication code</Label>
          <Input
            autoComplete="one-time-code"
            id="sign-in-code"
            inputMode="numeric"
            onChange={(event) => setCode(event.target.value)}
            pattern="[0-9]{6}"
            required
            value={code}
          />
        </div>
        <Button
          className="w-full rounded-lg font-semibold"
          disabled={isSubmitting}
          size="lg"
          type="submit"
        >
          {isSubmitting ? 'Verifying…' : 'Verify and sign in'}
        </Button>
      </form>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void signIn();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          autoComplete="username"
          className="h-10 rounded-lg"
          id="email"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="name@company.com"
          required
          type="email"
          value={email}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          autoComplete="current-password"
          className="h-10 rounded-lg"
          id="password"
          onChange={(event) => setPassword(event.target.value)}
          required
          value={password}
        />
      </div>

      <Button
        className="w-full rounded-lg font-semibold"
        disabled={isSubmitting}
        size="lg"
        type="submit"
      >
        {isSubmitting ? (
          <LoaderCircleIcon className="animate-spin" />
        ) : (
          <ArrowRightIcon />
        )}
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
};
