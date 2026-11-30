import {
  roleCreateSchema,
  roleSchema,
  roleUpdateSchema,
} from '@fleeterp/contracts';
import { z } from 'zod';

import {
  createRole,
  listRoles,
  removeRole,
  updateRole,
} from '#/modules/role/roleService';
import {
  protectedProcedure,
  requireAnyPermission,
  requirePermission,
} from './base';

/**
 * Settings → Roles. Reading the list is shared with the Members screen, which
 * needs it to offer roles; changing what a role grants is `manageRoles` alone.
 */
export const rolesRouter = {
  list: protectedProcedure
    .use(
      requireAnyPermission('workspace.manageRoles', 'workspace.manageMembers'),
    )
    .output(z.array(roleSchema))
    .handler(({ context }) => listRoles(context.workspaceId)),

  create: protectedProcedure
    .use(requirePermission('workspace.manageRoles'))
    .input(roleCreateSchema)
    .output(roleSchema)
    .handler(({ input, context }) =>
      createRole(context.workspaceId, context.user.id, input),
    ),

  update: protectedProcedure
    .use(requirePermission('workspace.manageRoles'))
    .input(roleUpdateSchema)
    .output(roleSchema)
    .handler(({ input, context }) =>
      updateRole(context.workspaceId, context.user.id, input),
    ),

  remove: protectedProcedure
    .use(requirePermission('workspace.manageRoles'))
    .input(z.object({ roleId: z.uuid() }))
    .output(z.object({ roleId: z.uuid() }))
    .handler(async ({ input, context }) => {
      await removeRole(context.workspaceId, context.user.id, input.roleId);

      return { roleId: input.roleId };
    }),
};
