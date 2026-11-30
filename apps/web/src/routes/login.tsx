import { createFileRoute, redirect } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { z } from 'zod';
import { getSessionOrNull } from '@/lib/authClient';
import { pageHead } from '@/lib/pageHead';
import { LoginPage } from '@/modules/auth/LoginPage';

const searchSchema = z.object({
  // Where to return to after signing in, so a deep link survives a session
  // expiry instead of dumping the user on a dashboard.
  redirect: z.string().optional(),
});

export const Route = createFileRoute('/login')({
  validateSearch: zodValidator(searchSchema),
  beforeLoad: async () => {
    const data = await getSessionOrNull();

    if (data !== null) {
      throw redirect({ to: '/' });
    }
  },
  head: () => pageHead('Sign in'),
  component: LoginRoute,
});

function LoginRoute() {
  return <LoginPage redirect={Route.useSearch().redirect} />;
}
