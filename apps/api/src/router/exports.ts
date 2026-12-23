import { recordExportSchema, reportExportSchema } from '@fleeterp/contracts';
import { z } from 'zod';

import { exportRecords, exportReport } from '#/modules/export/exportService';
import {
  protectedProcedure,
  requirePermission,
  requireRecordPermission,
} from './base';

/**
 * A file per call, returned as the procedure's result — oRPC carries a `File`
 * like any other value, so an export is gated like every other procedure
 * rather than being a route of its own.
 */
export const exportsRouter = {
  records: protectedProcedure
    .use(requirePermission('record.export'))
    .input(recordExportSchema)
    .use(requireRecordPermission('read'), (input) => input.objectName)
    .output(z.file())
    .handler(({ input, context }) =>
      exportRecords(context.workspaceId, input, {
        workspaceId: context.workspaceId,
        userId: context.user.id,
        permissions: context.permissions,
      }),
    ),

  report: protectedProcedure
    .use(requirePermission('record.export'))
    .use(requirePermission('report.read'))
    .input(reportExportSchema)
    .output(z.file())
    .handler(({ input, context }) => exportReport(context, input)),
};
