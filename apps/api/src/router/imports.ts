import {
  importFailedRowsInputSchema,
  importFileSchema,
  importJobResultSchema,
  importJobSchema,
  importLatestInputSchema,
  importRunInputSchema,
  recordPermission,
} from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';
import { downloadFailedRows } from '#/modules/import/importDownloads';
import { latestImport, runImport } from '#/modules/import/importService';
import { importTemplate } from '#/modules/import/importTemplates';
import {
  protectedProcedure,
  requirePermission,
  requireRecordPermission,
} from './base';
import { toWriteContext } from './context';

const base = protectedProcedure.use(requirePermission('metadata.read'));

export const importsRouter = {
  run: base
    .input(importRunInputSchema)
    .use(requireRecordPermission('create'), (input) => input.objectName)
    .output(importJobSchema)
    .handler(({ input, context }) => {
      if (
        input.duplicateMode === 'update' &&
        !context.permissions.has(recordPermission(input.objectName, 'update'))
      ) {
        throw new ORPCError('FORBIDDEN', {
          message: `Missing ${recordPermission(input.objectName, 'update')}`,
        });
      }
      return runImport(toWriteContext(context), input);
    }),

  latest: base
    .input(importLatestInputSchema)
    .use(requireRecordPermission('read'), (input) => input.objectName)
    .output(importJobResultSchema)
    .handler(({ input, context }) =>
      latestImport(context.workspaceId, input.objectName),
    ),

  template: base
    .input(importLatestInputSchema)
    .output(importFileSchema)
    .handler(({ input, context }) =>
      importTemplate(context.workspaceId, input.objectName),
    ),

  failedRows: base
    .input(importFailedRowsInputSchema)
    .output(importFileSchema)
    .handler(async ({ input, context }) => {
      const file = await downloadFailedRows(context.workspaceId, input.jobId);
      if (file === null)
        throw new ORPCError('NOT_FOUND', {
          message: 'No import job with this id',
        });
      if (!context.permissions.has(recordPermission(file.objectName, 'read'))) {
        throw new ORPCError('FORBIDDEN', {
          message: `Missing ${recordPermission(file.objectName, 'read')}`,
        });
      }
      return { fileName: file.fileName, content: file.content };
    }),
};
