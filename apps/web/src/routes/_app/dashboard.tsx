import { createFileRoute } from '@tanstack/react-router';
import { pageHead } from '@/lib/pageHead';
import { DashboardPage } from '@/modules/dashboard/DashboardPage';

export const Route = createFileRoute('/_app/dashboard')({
  head: () => pageHead('Dashboard'),
  component: DashboardPage,
});
