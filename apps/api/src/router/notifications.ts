import {
  notificationListInputSchema,
  notificationPageSchema,
  notificationTargetSchema,
} from '@fleeterp/contracts';
import { z } from 'zod';

import {
  dismissNotifications,
  listNotifications,
  markNotificationsRead,
} from '#/modules/notification/notificationService';
import { protectedProcedure, requirePermission } from './base';
import type { AuthedContext } from './context';

const ownerOf = (context: AuthedContext) => ({
  workspaceId: context.workspaceId,
  userId: context.user.id,
});

const changed = z.object({ count: z.number().int() });

/** The caller's own feed. Nothing here takes a user id from the request. */
export const notificationsRouter = {
  list: protectedProcedure
    .use(requirePermission('notification.read'))
    .input(notificationListInputSchema)
    .output(notificationPageSchema)
    .handler(({ input, context }) =>
      listNotifications(ownerOf(context), input),
    ),

  markRead: protectedProcedure
    .use(requirePermission('notification.read'))
    .input(notificationTargetSchema)
    .output(changed)
    .handler(({ input, context }) =>
      markNotificationsRead(ownerOf(context), input),
    ),

  dismiss: protectedProcedure
    .use(requirePermission('notification.read'))
    .input(notificationTargetSchema)
    .output(changed)
    .handler(({ input, context }) =>
      dismissNotifications(ownerOf(context), input),
    ),
};
