import type { NotificationKind } from '@fleeterp/contracts';

import { notification } from '#/db/schema/notification';
import type { Queryable } from '#/metadata/recordNumbering';
import { membersHolding } from '#/modules/role/membersHolding';

export type NotificationMessage = {
  kind: NotificationKind;
  title: string;
  body?: string | null;
  // What opening it shows; a list when there is no one record.
  objectName?: string | null;
  recordId?: string | null;
};

/**
 * Puts a message in each recipient's feed.
 *
 * Written through the caller's transaction when it has one: a notification
 * about a write that rolled back is a notification about nothing.
 */
export const notify = async (
  tx: Queryable,
  workspaceId: string,
  recipientIds: readonly string[],
  message: NotificationMessage,
): Promise<void> => {
  const recipients = [...new Set(recipientIds)];

  if (recipients.length === 0) return;

  await tx.insert(notification).values(
    recipients.map((recipientId) => ({
      workspaceId,
      recipientId,
      kind: message.kind,
      title: message.title,
      body: message.body ?? null,
      objectName: message.objectName ?? null,
      recordId: message.recordId ?? null,
    })),
  );
};

/**
 * Tells everyone whose roles grant `permission` — the people who can act on
 * it — except whoever caused it, who does not need telling what they did.
 */
export const notifyHolders = async (
  tx: Queryable,
  workspaceId: string,
  permission: string,
  message: NotificationMessage,
  except?: string,
): Promise<void> =>
  notify(
    tx,
    workspaceId,
    (await membersHolding(workspaceId, permission)).filter(
      (userId) => userId !== except,
    ),
    message,
  );
