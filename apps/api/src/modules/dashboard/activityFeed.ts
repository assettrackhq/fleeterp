import type { Dashboard } from '@fleeterp/contracts';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';

import { db } from '#/db/client';
import { activityLog } from '#/db/schema/activityLog';
import { user } from '#/db/schema/auth';
import { listObjects } from '#/metadata/metadataService';
import { labelsFor } from '#/metadata/relationLabels';

const FEED_LENGTH = 8;

/**
 * What happened last, across every object.
 *
 * The log stores an object name and a record id, so the names have to be read
 * back — one query per distinct object in the feed, never one per entry. A
 * record that has since been deleted has no label to read, so its label is
 * null: the feed still says an asset was deleted rather than pretending the
 * entry is gone too, and the client does not link to a page that is not there.
 */
export const recentActivity = async (
  workspaceId: string,
  canRead: (objectName: string) => boolean,
): Promise<Dashboard['recentActivity']> => {
  const objects = await listObjects(workspaceId);
  const readable = objects
    .map((object) => object.namePlural)
    .filter((name) => canRead(name));

  if (readable.length === 0) return [];

  const entries = await db
    .select({
      id: activityLog.id,
      objectName: activityLog.objectName,
      recordId: activityLog.recordId,
      action: activityLog.action,
      at: activityLog.at,
      actorName: user.name,
    })
    .from(activityLog)
    .leftJoin(user, eq(user.id, activityLog.actorId))
    .where(
      and(
        eq(activityLog.workspaceId, workspaceId),
        // Only what the caller could open: a feed row is a link to a record.
        inArray(activityLog.objectName, readable),
      ),
    )
    .orderBy(desc(activityLog.at), asc(activityLog.id))
    .limit(FEED_LENGTH);

  if (entries.length === 0) return [];

  const byName = new Map(
    objects.map((object) => [object.namePlural, object] as const),
  );
  const names = [...new Set(entries.map((entry) => entry.objectName))].filter(
    (name) => byName.has(name),
  );

  const labels = new Map(
    await Promise.all(
      names.map(
        async (name) =>
          [
            name,
            await labelsFor(
              workspaceId,
              name,
              entries
                .filter((entry) => entry.objectName === name)
                .map((entry) => entry.recordId),
            ),
          ] as const,
      ),
    ),
  );

  return entries.flatMap((entry) => {
    const object = byName.get(entry.objectName);

    if (object === undefined) return [];

    const label = labels.get(entry.objectName)?.get(entry.recordId);

    return [
      {
        id: entry.id,
        objectName: entry.objectName,
        objectLabel: object.labelSingular,
        recordId: entry.recordId,
        recordLabel:
          label === undefined
            ? null
            : label === ''
              ? object.labelSingular
              : label,
        action: entry.action,
        at: entry.at.toISOString(),
        actorName: entry.actorName,
      },
    ];
  });
};
