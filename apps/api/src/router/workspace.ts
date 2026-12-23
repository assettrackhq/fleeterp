import {
  documentSettingsSchema,
  documentSettingsUpdateSchema,
  emailAccountSchema,
  emailAccountTypeSchema,
  emailAccountUpsertSchema,
  paymentReminderSettingsSchema,
  workspaceProfileSchema,
  workspaceProfileUpdateSchema,
} from '@fleeterp/contracts';
import { z } from 'zod';

import {
  getDocumentSettings,
  updateDocumentSettings,
} from '#/modules/workspace/documentSettingsService';
import {
  getPaymentReminderSettings,
  updatePaymentReminderSettings,
} from '#/modules/workspace/paymentReminderSettingsService';
import {
  getProfile,
  listEmailAccounts,
  removeEmailAccount,
  updateProfile,
  upsertEmailAccount,
} from '#/modules/workspace/profileService';
import { protectedProcedure, requirePermission } from './base';

/**
 * The workspace's own settings screen.
 *
 * Two rules this router keeps:
 *
 * 1. Every procedure carries a permission, so the company record is guarded on
 *    the route, not by whether the menu shows an entry for it.
 * 2. The credential procedures are gated on `workspace.manageCredentials`
 *    rather than on `workspace.read`, and none of them can return a password:
 *    `emailAccountSchema` has no field for one.
 */
export const workspaceRouter = {
  get: protectedProcedure
    .use(requirePermission('workspace.read'))
    .output(workspaceProfileSchema)
    .handler(({ context }) => getProfile(context.workspaceId)),

  update: protectedProcedure
    .use(requirePermission('workspace.update'))
    .input(workspaceProfileUpdateSchema)
    .output(workspaceProfileSchema)
    .handler(({ input, context }) =>
      updateProfile(context.workspaceId, context.user.id, input),
    ),

  documentSettings: protectedProcedure
    .use(requirePermission('workspace.read'))
    .output(documentSettingsSchema)
    .handler(({ context }) => getDocumentSettings(context.workspaceId)),

  updateDocumentSettings: protectedProcedure
    .use(requirePermission('workspace.update'))
    .input(documentSettingsUpdateSchema)
    .output(documentSettingsSchema)
    .handler(({ input, context }) =>
      updateDocumentSettings(context.workspaceId, context.user.id, input),
    ),

  paymentReminderSettings: protectedProcedure
    .use(requirePermission('workspace.read'))
    .output(paymentReminderSettingsSchema)
    .handler(({ context }) => getPaymentReminderSettings(context.workspaceId)),

  updatePaymentReminderSettings: protectedProcedure
    .use(requirePermission('workspace.update'))
    .input(paymentReminderSettingsSchema)
    .output(paymentReminderSettingsSchema)
    .handler(({ input, context }) =>
      updatePaymentReminderSettings(
        context.workspaceId,
        context.user.id,
        input,
      ),
    ),

  listEmailAccounts: protectedProcedure
    .use(requirePermission('workspace.manageCredentials'))
    .output(z.array(emailAccountSchema))
    .handler(({ context }) => listEmailAccounts(context.workspaceId)),

  upsertEmailAccount: protectedProcedure
    .use(requirePermission('workspace.manageCredentials'))
    .input(emailAccountUpsertSchema)
    .output(emailAccountSchema)
    .handler(({ input, context }) =>
      upsertEmailAccount(context.workspaceId, context.user.id, input),
    ),

  removeEmailAccount: protectedProcedure
    .use(requirePermission('workspace.manageCredentials'))
    .input(z.object({ type: emailAccountTypeSchema }))
    .output(z.object({ type: emailAccountTypeSchema }))
    .handler(async ({ input, context }) => {
      await removeEmailAccount(context.workspaceId, input.type);

      return { type: input.type };
    }),
};
