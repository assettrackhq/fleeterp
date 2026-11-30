import {
  memberCreateSchema,
  memberPasswordSchema,
  memberSchema,
  memberStatusSchema,
  memberUpdateSchema,
} from '@fleeterp/contracts';
import { z } from 'zod';

import {
  createMember,
  listMembers,
  setMemberPassword,
  setMemberStatus,
  updateMember,
} from '#/modules/member/memberService';
import { protectedProcedure, requirePermission } from './base';

/**
 * Settings → Members: the legacy user list, with the role on the membership
 * rather than on a global user row. One permission for all of it — whoever may
 * add a person may also take them out again.
 */
const membersProcedure = protectedProcedure.use(
  requirePermission('workspace.manageMembers'),
);

export const membersRouter = {
  list: membersProcedure
    .output(z.array(memberSchema))
    .handler(({ context }) => listMembers(context.workspaceId)),

  create: membersProcedure
    .input(memberCreateSchema)
    .output(memberSchema)
    .handler(({ input, context }) => createMember(context.workspaceId, input)),

  update: membersProcedure
    .input(memberUpdateSchema)
    .output(memberSchema)
    .handler(({ input, context }) => updateMember(context.workspaceId, input)),

  setStatus: membersProcedure
    .input(memberStatusSchema)
    .output(memberSchema)
    .handler(({ input, context }) =>
      setMemberStatus(context.workspaceId, context.user.id, input),
    ),

  // Returns nothing: a password is written and never read back.
  setPassword: membersProcedure
    .input(memberPasswordSchema)
    .output(z.object({ memberId: z.string() }))
    .handler(async ({ input, context }) => {
      await setMemberPassword(context.workspaceId, input);

      return { memberId: input.memberId };
    }),
};
