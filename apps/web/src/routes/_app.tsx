import { createFileRoute, redirect } from '@tanstack/react-router';
import { getSessionOrNull } from '@/lib/authClient';
import { AppShell, AppShellError } from '@/modules/navigation/AppShell';

// Authenticated layout. Everything below /_app assumes a session and an
// active workspace.
export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ location }) => {
    const data = await getSessionOrNull();

    if (data === null) {
      throw redirect({ to: '/login', search: { redirect: location.href } });
    }

    return { session: data.session, user: data.user };
  },
  component: AppShell,
  errorComponent: AppShellError,
});
