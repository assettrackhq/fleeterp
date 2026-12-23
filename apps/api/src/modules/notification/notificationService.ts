import type {
  AppNotification,
  NotificationPage,
  NotificationTarget,
} from '@fleeterp/contracts';
import { and, count, eq, inArray, isNull, type SQL } from 'drizzle-orm';

import { db } from '#/db/client';
import { notification } from '#/db/schema/notification';
import {
  afterCursor,
  cursorOrder,
  decodeCursor,
  encodeCursor,
  keysetPage,
} from '#/metadata/cursor';

/** Whose feed: the workspace and the user come from the session. */
export type FeedOwner = { workspaceId: string; userId: string };

const mine = (owner: FeedOwner): SQL | undefined =>
  and(
    eq(notification.workspaceId, owner.workspaceId),
    eq(notification.recipientId, owner.userId),
  );

const targeted = (owner: FeedOwner, target: NotificationTarget) =>
  and(
    mine(owner),
    target.ids === undefined ? undefined : inArray(notification.id, target.ids),
  );

const toWire = (row: typeof notification.$inferSelect): AppNotification => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  body: row.body,
  link:
    row.objectName === null
      ? null
      : { objectName: row.objectName, recordId: row.recordId },
  isRead: row.readAt !== null,
  createdAt: row.createdAt.toISOString(),
});

/** The caller's feed, newest first, with the number the bell shows. */
export const listNotifications = async (
  owner: FeedOwner,
  query: { cursor?: string; limit: number },
): Promise<NotificationPage> => {
  const [rows, [unread]] = await Promise.all([
    db
      .select()
      .from(notification)
      .where(
        and(
          mine(owner),
          query.cursor === undefined
            ? undefined
            : afterCursor(
                notification.createdAt,
                notification.id,
                decodeCursor(query.cursor),
                true,
              ),
        ),
      )
      // Newest first; id asc breaks createdAt ties into one cursor-stable order.
      .orderBy(...cursorOrder(notification.createdAt, notification.id, true))
      .limit(query.limit + 1),
    db
      .select({ count: count() })
      .from(notification)
      .where(and(mine(owner), isNull(notification.readAt))),
  ]);

  const page = keysetPage(rows, query.limit, (last) =>
    encodeCursor({ value: last.createdAt, id: last.id }),
  );

  return {
    items: page.rows.map(toWire),
    unreadCount: unread?.count ?? 0,
    nextCursor: page.nextCursor,
  };
};

/** Marks the named notifications read, or all of the caller's. */
export const markNotificationsRead = async (
  owner: FeedOwner,
  target: NotificationTarget,
): Promise<{ count: number }> => {
  const updated = await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(targeted(owner, target), isNull(notification.readAt)))
    .returning({ id: notification.id });

  return { count: updated.length };
};

/**
 * Clears the named notifications, or the caller's whole feed. A row is
 * deleted: a notification is its recipient's to throw away, and what it
 * pointed at keeps its own history (`db/schema/notification.ts`).
 */
export const dismissNotifications = async (
  owner: FeedOwner,
  target: NotificationTarget,
): Promise<{ count: number }> => {
  const deleted = await db
    .delete(notification)
    .where(targeted(owner, target))
    .returning({ id: notification.id });

  return { count: deleted.length };
};
