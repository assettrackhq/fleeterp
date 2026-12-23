import { createFileRoute } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { orpc } from '@/lib/orpc';
import { pageHead } from '@/lib/pageHead';
import { SettingsPage } from '@/modules/workspace/SettingsPage';
import { settingsSearchSchema } from '@/modules/workspace/settingsSearchSchema';

export const Route = createFileRoute('/_app/settings')({
  validateSearch: zodValidator(settingsSearchSchema),
  loaderDeps: ({ search }) => ({ tab: search.tab }),
  // Warms what the open tab reads, so its panels do not wait on each other.
  // Failures are left to the panel: a tab the caller may not open is never
  // rendered, and its refused query must not fail the whole route.
  loader: async ({ context: { queryClient }, deps }) => {
    const roles = orpc.roles.list.queryOptions({ input: {} });

    if (deps.tab === 'members') {
      await Promise.all([
        queryClient.prefetchQuery(
          orpc.members.list.queryOptions({ input: {} }),
        ),
        queryClient.prefetchQuery(roles),
      ]);
    } else if (deps.tab === 'roles') {
      await queryClient.prefetchQuery(roles);
    } else if (deps.tab !== 'security') {
      await queryClient.prefetchQuery(
        orpc.workspace.get.queryOptions({ input: {} }),
      );
    }
  },
  head: () => pageHead('Settings'),
  component: SettingsPage,
});
