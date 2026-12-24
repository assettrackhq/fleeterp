import type { ActivityEntry, ActivityQuery } from '@fleeterp/contracts';
import { and, asc, desc, eq, gt, lt, or } from 'drizzle-orm';

import { db } from '#/db/client';
import { activityLog } from '#/db/schema/activityLog';
import { user } from '#/db/schema/auth';
import { decodeCursor, encodeCursor } from './cursor';
import { getObject, type ObjectDefinition } from './metadataService';
import { isAssignedOnly, requireReadableRecord } from './readScope';
import type { Tx } from './recordNumbering';
import type { ActorContext } from './recordRules';
import { resolveRelations } from './relationLabels';

export type ActivityWrite = {
  workspaceId: string;
  objectName: string;
  recordId: string;
  action: 'created' | 'updated' | 'deleted';
  changes?: Record<string, { from: unknown; to: unknown }>;
  actorId: string | null;
};

/**
 * Appends to the log. It never throws into the caller's path: a write that
 * succeeded must not be reported as failed because its history entry did not
 * land — the record is the product, the log is the account of it.
 */
const toRows = (entries: ActivityWrite[]) =>
  entries.map((entry) => ({
    workspaceId: entry.workspaceId,
    objectName: entry.objectName,
    recordId: entry.recordId,
    action: entry.action,
    changes: entry.changes ?? {},
    actorId: entry.actorId,
  }));

export const recordActivity = async (
  entries: ActivityWrite[],
): Promise<void> => {
  if (entries.length === 0) return;

  try {
    await db.insert(activityLog).values(toRows(entries));
  } catch (error) {
    // Logged rather than swallowed silently — a history that stops filling up
    // is a bug, just not one that should fail the user's save.
    console.error('activity log write failed', error);
  }
};

/**
 * The same entries, inside the caller's transaction — for what a write does to
 * *other* records (a job form completing moves its asset), whose history must
 * not outlive a rollback of that write.
 *
 * Unlike `recordActivity` this throws: inside a transaction a failed insert
 * has already aborted the write, and swallowing it would only move the error
 * to the next statement.
 */
export const recordActivityIn = async (
  tx: Tx,
  entries: ActivityWrite[],
): Promise<void> => {
  if (entries.length === 0) return;

  await tx.insert(activityLog).values(toRows(entries));
};

/**
 * Relation values in a diff are the foreign keys the row actually holds, so a
 * changed customer reads as one uuid replacing another. The labels are resolved
 * here, at read time, by the same function the list screen uses: resolving them
 * when the entry is written would put a query on the save path, and a label
 * frozen at write time would go stale the moment the target is renamed.
 *
 * Each change contributes a `from` row and a `to` row, in that order, so the
 * whole page costs one query per relation field rather than one per entry.
 */
const withResolvedRelations = async (
  workspaceId: string,
  object: ObjectDefinition,
  entries: ActivityEntry[],
): Promise<ActivityEntry[]> => {
  const sides = entries.flatMap((entry) => [
    Object.fromEntries(
      Object.entries(entry.changes).map(([name, change]) => [
        name,
        change.from,
      ]),
    ),
    Object.fromEntries(
      Object.entries(entry.changes).map(([name, change]) => [name, change.to]),
    ),
  ]);

  if (sides.length === 0) return entries;

  const resolved = await resolveRelations(workspaceId, object, sides);

  return entries.map((entry, index) => ({
    ...entry,
    changes: Object.fromEntries(
      Object.keys(entry.changes).map((name) => [
        name,
        {
          from: resolved[index * 2]?.[name] ?? null,
          to: resolved[index * 2 + 1]?.[name] ?? null,
        },
      ]),
    ),
  }));
};

/**
 * The entries below the one the cursor names.
 *
 * One import writes its whole batch in a single statement, so those entries
 * share `at` exactly; `at < cursor` would walk past the rest of the batch the
 * moment a page boundary landed inside it. The id orders what the timestamp
 * cannot.
 */
const olderThan = (cursor: string) => {
  const { value, id } = decodeCursor(cursor);
  const at = new Date(String(value));

  return or(
    lt(activityLog.at, at),
    and(eq(activityLog.at, at), gt(activityLog.id, id)),
  );
};

/**
 * One record's history, newest first, keyset-paginated on `(at, id)`.
 *
 * The actor's name is joined in here rather than resolved by the client: a
 * history panel would otherwise issue one request per distinct user.
 */
export const listActivity = async (
  workspaceId: string,
  query: ActivityQuery,
  actor?: ActorContext,
): Promise<{ entries: ActivityEntry[]; nextCursor: string | null }> => {
  // Validates the object exists and is readable in this workspace before the
  // log is queried by name.
  const object = await getObject(workspaceId, query.objectName);
  if (actor !== undefined) {
    await requireReadableRecord(actor, query.objectName, query.recordId);
  }

  const rows = await db
    .select({
      id: activityLog.id,
      action: activityLog.action,
      changes: activityLog.changes,
      at: activityLog.at,
      actorId: activityLog.actorId,
      actorName: user.name,
    })
    .from(activityLog)
    .leftJoin(user, eq(user.id, activityLog.actorId))
    .where(
      and(
        eq(activityLog.workspaceId, workspaceId),
        eq(activityLog.objectName, query.objectName),
        eq(activityLog.recordId, query.recordId),
        query.cursor === undefined ? undefined : olderThan(query.cursor),
      ),
    )
    .orderBy(desc(activityLog.at), asc(activityLog.id))
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  const last = page.at(-1);

  const entries = await withResolvedRelations(
    workspaceId,
    object,
    page.map((row) => ({
      id: row.id,
      action: row.action,
      // Private job JSON is absent from every assigned-technician read,
      // including the before/after payloads in this record's history.
      changes: Object.fromEntries(
        Object.entries((row.changes ?? {}) as ActivityEntry['changes']).filter(
          ([name]) =>
            name !== 'details' ||
            object.namePlural !== 'job-forms' ||
            !isAssignedOnly(actor),
        ),
      ),
      at: row.at.toISOString(),
      actorId: row.actorId,
      actorName: row.actorName,
    })),
  );

  return {
    entries,
    nextCursor:
      hasMore && last !== undefined
        ? encodeCursor({ value: last.at.toISOString(), id: last.id })
        : null,
  };
};
