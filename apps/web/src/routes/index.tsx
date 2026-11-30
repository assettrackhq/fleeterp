import { createFileRoute, redirect } from '@tanstack/react-router';

// The dashboard is the landing page now that it aggregates something. It stays
// a redirect rather than a route of its own so there is one dashboard URL to
// link to, not two.
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/dashboard' });
  },
});
