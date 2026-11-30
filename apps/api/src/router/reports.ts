import {
  reportPageSchema,
  reportQuerySchema,
  reportSummarySchema,
} from '@fleeterp/contracts';
import { z } from 'zod';

import { listReports, runReport } from '#/modules/report/registry';
import { protectedProcedure, requirePermission } from './base';

/**
 * Two procedures for every report there will ever be: what reports exist, and
 * run one. The sidebar's Reports section is the first; a report screen is the
 * second, rendering whatever columns come back.
 */
export const reportsRouter = {
  list: protectedProcedure
    .use(requirePermission('report.read'))
    .input(z.object({}))
    .output(z.array(reportSummarySchema))
    .handler(({ context }) =>
      listReports(context.permissions).map((report) => ({
        name: report.name,
        label: report.label,
        description: report.description,
        icon: report.icon,
      })),
    ),

  run: protectedProcedure
    .use(requirePermission('report.read'))
    .input(reportQuerySchema)
    .output(reportPageSchema)
    .handler(({ input, context }) => runReport(context, input)),
};
