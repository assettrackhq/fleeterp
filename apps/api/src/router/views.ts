import { viewSchema } from '@fleeterp/contracts';
import { and, asc, eq, isNull, or } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '#/db/client';
import { view } from '#/db/schema/metadata';
import { getObject } from '#/metadata/metadataService';
import {
  protectedProcedure,
  requirePermission,
  requireRecordPermission,
} from './base';

/**
 * Views are what replace the legacy system's hardcoded status tabs. A tab bar
 * on a list screen is the object's views; "Open job forms" becomes a saved
 * filter a user can create, rather than a summary line a developer hardcodes.
 */
export const viewsRouter = {
  listForObject: protectedProcedure
    .use(requirePermission('metadata.read'))
    .input(z.object({ objectName: z.string() }))
    .use(requireRecordPermission('read'), (input) => input.objectName)
    .output(z.array(viewSchema))
    .handler(async ({ input, context }) => {
      const object = await getObject(context.workspaceId, input.objectName);

      const rows = await db
        .select()
        .from(view)
        .where(
          and(
            eq(view.workspaceId, context.workspaceId),
            eq(view.objectMetadataId, object.id),
            isNull(view.deletedAt),
            // Shared views, plus the caller's own private ones. Another user's
            // private view is not visible, which is the entire point of the
            // ownerId column.
            or(isNull(view.ownerId), eq(view.ownerId, context.user.id)),
          ),
        )
        .orderBy(asc(view.position));

      return rows.map((row) => viewSchema.parse(row));
    }),
};
