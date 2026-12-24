import { useQuery } from '@tanstack/react-query';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { Link, Outlet, useRouter } from '@tanstack/react-router';
import { Suspense, useEffect } from 'react';
import { FieldFormatProvider } from '@/modules/field/FieldFormatContext';
import { sessionQueryOptions } from '@/modules/permissions/hooks/usePermission';
import { Skeleton } from '@/ui/data-display/skeleton';
import { TwoFactorGate } from '../auth/components/TwoFactorGate';
import { CommandMenu } from '../command-menu/components/CommandMenu';
import { RecordSidePanel } from '../side-panel/components/RecordSidePanel';
import { MobileTopBar } from './components/MobileTopBar';
import { NavigationSidebar } from './components/NavigationSidebar';
import { useNavigationStore } from './stores/navigationStore';

/**
 * The authenticated layout. Deliberately thin: the sidebar reads the object
 * catalogue, so adding a business object adds a menu entry with no edit here.
 *
 * Two columns from `md` up. Below it the sidebar is a drawer and the screen
 * gains a top bar, because 240px of menu on a 375px phone leaves no screen.
 */
// Until the session answers, formatted values use no currency fallback and the
// reader's own locale — the same state as a workspace without settings yet.
const NO_WORKSPACE_FORMAT = { currencyCode: '', locale: '' };

export const AppShell = () => {
  const router = useRouter();
  const { data: session } = useQuery(sessionQueryOptions());
  const format = session?.workspace ?? NO_WORKSPACE_FORMAT;

  // Every menu row is a router Link rather than a handler of ours, so the
  // drawer closes on the navigation rather than on the click — which also
  // covers the back button and a ⌘K jump.
  useEffect(
    () =>
      router.subscribe('onResolved', () =>
        useNavigationStore.getState().closeDrawer(),
      ),
    [router],
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <Suspense fallback={null}>
        <TwoFactorGate />
      </Suspense>
      <Suspense
        fallback={
          <Skeleton className="hidden h-full w-60 rounded-none md:block" />
        }
      >
        <NavigationSidebar />
      </Suspense>

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <MobileTopBar />

        <div className="flex min-h-0 flex-1 flex-col px-3 py-3 md:px-4">
          <FieldFormatProvider value={format}>
            <Outlet />
          </FieldFormatProvider>
        </div>
      </main>

      <Suspense fallback={null}>
        <RecordSidePanel />
      </Suspense>

      <Suspense fallback={null}>
        <CommandMenu />
      </Suspense>
    </div>
  );
};

export const AppShellError = ({ error }: ErrorComponentProps) => (
  <div className="flex h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
    <p className="text-sm font-medium">Something went wrong</p>
    <p className="max-w-md text-sm text-muted-foreground">
      {error instanceof Error ? error.message : 'Unexpected error'}
    </p>
    <Link className="text-sm text-accent hover:underline" to="/">
      Back to the start
    </Link>
  </div>
);
