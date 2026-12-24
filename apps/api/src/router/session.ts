import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '#/db/client';
import { workspaceProfile } from '#/db/schema/workspaceProfile';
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
        // What the shell formats numbers with: the company's own currency
        // until a record carries its own snapshot, and its locale.
        workspace: z.object({
          currencyCode: z.string(),
          locale: z.string(),
          timeZone: z.string(),
        }),
      }),
    )
    .handler(async ({ context }) => {
      const [profile] = await db
        .select({
          currencyCode: workspaceProfile.currencyCode,
          locale: workspaceProfile.locale,
          timeZone: workspaceProfile.timeZone,
        })
        .from(workspaceProfile)
        .where(eq(workspaceProfile.workspaceId, context.workspaceId))
        .limit(1);

      return {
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
        workspace: {
          currencyCode: profile?.currencyCode ?? '',
          locale: profile?.locale ?? '',
          timeZone: profile?.timeZone ?? 'UTC',
        },
      };
    }),
};
