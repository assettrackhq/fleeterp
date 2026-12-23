import { z } from 'zod';

/**
 * What an in-app notification can be about. The server says which kind it is
 * and the client decides how that looks — an icon is presentation, and does
 * not travel over the wire any more than a colour does.
 */
export const NOTIFICATION_KINDS = [
  // A job form was completed and its work can be invoiced.
  'jobFormAssigned',
  'jobFormCompleted',
  // The nightly run raised invoices that are waiting to be posted.
  'invoicesRaised',
  // An e-mail someone queued was refused by the mail server for good.
  'mailFailed',
] as const;

export const notificationKindSchema = z.enum(NOTIFICATION_KINDS);
export type NotificationKind = z.infer<typeof notificationKindSchema>;

export const notificationSchema = z.object({
  id: z.uuid(),
  kind: notificationKindSchema,
  title: z.string(),
  body: z.string().nullable(),
  // Where opening it goes: a record, or the object's list when there is no
  // one record to open ("the run raised twelve invoices").
  link: z
    .object({ objectName: z.string(), recordId: z.uuid().nullable() })
    .nullable(),
  isRead: z.boolean(),
  createdAt: z.string(),
});

export const notificationListInputSchema = z.object({
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const notificationPageSchema = z.object({
  items: z.array(notificationSchema),
  // Across the whole feed, not the page: it is the number on the bell.
  unreadCount: z.number().int(),
  nextCursor: z.string().nullable(),
});

/**
 * Which of the caller's notifications an action applies to. Naming none means
 * all of them — the legacy feed's *Mark all as read* and *Delete all*.
 */
export const notificationTargetSchema = z.object({
  ids: z.array(z.uuid()).min(1).optional(),
});

export type AppNotification = z.infer<typeof notificationSchema>;
export type NotificationPage = z.infer<typeof notificationPageSchema>;
export type NotificationTarget = z.infer<typeof notificationTargetSchema>;
