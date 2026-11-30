import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { orpc } from '@/lib/orpc';
import { pageHead } from '@/lib/pageHead';
import { ReportPage } from '@/modules/report/ReportPage';

// The report's state lives in the URL for the same reason a list screen's does:
// a filtered report is a link someone can send.
const reportSearchSchema = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  scopeId: z.string().uuid().optional(),
});

export const Route = createFileRoute('/_app/reports/$reportName')({
  validateSearch: reportSearchSchema,
  // Only so the tab can say "SIM cards on assets" rather than the slug: the
  // label is the sidebar's, and this warms the same cache entry it reads.
  loader: async ({ context, params }) => {
    const reports = await context.queryClient.ensureQueryData(
      orpc.reports.list.queryOptions({ input: {} }),
    );

    return {
      report: reports.find((candidate) => candidate.name === params.reportName),
    };
  },
  head: ({ loaderData, params }) =>
    pageHead(loaderData?.report?.label ?? params.reportName),
  component: ReportPage,
});
