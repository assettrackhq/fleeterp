import { dashboardSchema, recordPermission } from '@fleeterp/contracts';
import { z } from 'zod';

import { getDashboard } from '#/modules/dashboard/dashboardService';
import { protectedProcedure, requirePermission } from './base';

/**
 * Open to every member; what it shows is narrowed to the objects they may read
 * (`getDashboard`), because it says what a list screen would, in fewer rows.
 */
export const dashboardRouter = {
  get: protectedProcedure
    .use(requirePermission('metadata.read'))
    .input(z.object({}))
    .output(dashboardSchema)
    .handler(({ context }) =>
      getDashboard(
        context.workspaceId,
        (objectName) =>
          context.permissions.has(recordPermission(objectName, 'read')),
        {
          workspaceId: context.workspaceId,
          userId: context.user.id,
          permissions: context.permissions,
        },
      ),
    ),
};
