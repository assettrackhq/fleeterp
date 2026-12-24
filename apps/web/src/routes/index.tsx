import { createFileRoute, redirect } from '@tanstack/react-router';
import { sessionQueryOptions } from '@/modules/permissions/hooks/usePermission';

// The dashboard is the landing page now that it aggregates something. It stays
// a redirect rather than a route of its own so there is one dashboard URL to
// link to, not two.
export const Route = createFileRoute('/')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(
      sessionQueryOptions(),
    );
    const { permissions } = session;
    const isTechnicianOnly =
      permissions.includes('jobForm.myJobs') &&
      permissions.includes('job-forms:read') &&
      !permissions.includes('jobForm.readAll');
    throw redirect({ to: isTechnicianOnly ? '/my-jobs' : '/dashboard' });
  },
});
