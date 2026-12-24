import { createFileRoute } from '@tanstack/react-router';
import { pageHead } from '@/lib/pageHead';
import { MyJobsPage } from '@/modules/my-jobs/MyJobsPage';
export const Route = createFileRoute('/_app/my-jobs')({
  component: MyJobsPage,
  head: () => pageHead('My jobs'),
});
