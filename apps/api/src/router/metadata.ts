import { objectMetadataSchema } from '@fleeterp/contracts';
import { z } from 'zod';

import { listObjects } from '#/metadata/metadataService';
import { protectedProcedure, requirePermission } from './base';

/**
 * The catalogue the frontend boots with. One request, once, and every screen
 * in the application knows what objects exist and what fields they have.
 */
export const metadataRouter = {
  listObjects: protectedProcedure
    .use(requirePermission('metadata.read'))
    .output(z.array(objectMetadataSchema))
    .handler(async ({ context }) => {
      const objects = await listObjects(context.workspaceId);

      // tableName is server-only: the client addresses objects by name, never
      // by physical table.
      return objects.map(({ tableName: _tableName, ...object }) => object);
    }),
};
