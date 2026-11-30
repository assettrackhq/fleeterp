import { QueryClientProvider } from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { queryClient } from '@/lib/queryClient';
import { routeTree } from './routeTree.gen';
import '@/styles/index.css';

const router = createRouter({
  routeTree,
  context: { queryClient },
  // Routes read data through the query client, so the router never needs its
  // own cache layer.
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById('root');

if (rootElement === null) {
  throw new Error('Root element #root is missing from index.html');
}

// The public demo runs the API in this page (demoBuild.ts). Anywhere else the
// condition is false at build time and the import is dropped with it.
if (import.meta.env.VITE_DEMO === 'true') {
  const { startDemo } = await import('@/demo/startDemo');

  await startDemo(rootElement);
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);

// Only in a build. The dev server rewrites modules on every save, and a cache
// in front of that is a bug hunt rather than a feature. What the worker does
// and does not do is written at the top of public/sw.js.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
