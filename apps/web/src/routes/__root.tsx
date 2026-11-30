import type { QueryClient } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
} from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { pageHead } from '@/lib/pageHead';
import { useApplyTheme } from '@/modules/theme/useApplyTheme';
import { Toaster } from '@/ui/feedback/toaster';
import { TooltipProvider } from '@/ui/overlay/tooltip';

type RouterContext = {
  queryClient: QueryClient;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  // The defaults every screen inherits; each route below overrides the title
  // and the description with its own.
  head: () => pageHead(),
  component: RootLayout,
});

// Vite strips both devtools blocks from the production bundle: import.meta.env.DEV
// is statically false there, so the branch and its imports are dropped.
function RootLayout() {
  // The surface and the accent apply to every screen, which includes the
  // ones rendered before anyone has signed in.
  useApplyTheme();

  return (
    <TooltipProvider delayDuration={300}>
      {/* React hoists what this renders into <head>. */}
      <HeadContent />
      <Outlet />
      <Toaster />
      {import.meta.env.DEV && (
        <>
          <TanStackRouterDevtools position="bottom-left" />
          <ReactQueryDevtools buttonPosition="bottom-right" />
        </>
      )}
    </TooltipProvider>
  );
}
