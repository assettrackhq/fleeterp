import { z } from 'zod';

import { protectedProcedure } from './base';

/**
 * What the client needs to render a shell: who you are, which workspace you are
 * in, and what you may do. One of only two procedures without a
 * `requirePermission` — it is what tells the client which permissions it has.
 */
export const sessionRouter = {
  get: protectedProcedure
    .output(
      z.object({
        user: z.object({
          id: z.string(),
          name: z.string(),
          email: z.string(),
          image: z.string().nullable(),
          twoFactorEnabled: z.boolean().nullable().optional(),
          requiresTwoFactor: z.boolean(),
        }),
        workspaceId: z.string(),
        permissions: z.array(z.string()),
      }),
    )
    .handler(({ context }) => ({
      user: {
        id: context.user.id,
        name: context.user.name,
        email: context.user.email,
        image: context.user.image ?? null,
        twoFactorEnabled: context.user.twoFactorEnabled,
        requiresTwoFactor: context.requiresTwoFactor,
      },
      workspaceId: context.workspaceId,
      permissions: [...context.permissions],
    })),
};
