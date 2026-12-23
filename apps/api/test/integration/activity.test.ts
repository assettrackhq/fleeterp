import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { activityLog } from '#/db/schema/activityLog';
import { listActivity, recordActivity } from '#/metadata/activityService';
import { remove, update } from '#/metadata/recordMutationService';
import { makeAsset, makeAssetName, makeCustomer } from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('activity log', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const historyOf = async (recordId: string) =>
    listActivity(workspaceId, {
      objectName: 'customers',
      recordId,
      limit: 25,
    });

  it('records the creation with the values the row ended up with', async () => {
    const created = await makeCustomer(context, {
      businessName: 'Logged Ltd',
    });

    const { entries } = await historyOf(String(created.id));

    expect(entries).toHaveLength(1);
    expect(entries[0]?.action).toBe('created');
    expect(entries[0]?.changes.businessName?.to).toBe('Logged Ltd');
    expect(entries[0]?.actorId).toBe(context.userId);
  });

  it('records an update as a diff of what moved', async () => {
    const created = await makeCustomer(context, { businessName: 'Diff Ltd' });

    await update(context, {
      objectName: 'customers',
      recordId: String(created.id),
      values: { city: 'Lae', businessName: 'Diff Ltd' },
    });

    const { entries } = await historyOf(String(created.id));
    const updated = entries.find((entry) => entry.action === 'updated');

    expect(updated?.action).toBe('updated');
    expect(updated?.changes).toEqual({
      city: { from: null, to: 'Lae' },
    });
  });

  it('labels a changed relation rather than reporting two ids', async () => {
    const [assetName, first, second] = await Promise.all([
      makeAssetName(context, { name: 'Atrack AL300' }),
      makeCustomer(context, { businessName: 'Owner One Ltd' }),
      makeCustomer(context, { businessName: 'Owner Two Ltd' }),
    ]);

    const asset = await makeAsset(context, {
      assetNameId: String(assetName.id),
      customerId: String(first.id),
    });

    await update(context, {
      objectName: 'assets',
      recordId: String(asset.id),
      values: { customerId: String(second.id) },
    });

    const { entries } = await listActivity(workspaceId, {
      objectName: 'assets',
      recordId: String(asset.id),
      limit: 25,
    });

    expect(
      entries.find((entry) => entry.action === 'updated')?.changes.customerId,
    ).toEqual({
      from: { id: String(first.id), label: 'Owner One Ltd' },
      to: { id: String(second.id), label: 'Owner Two Ltd' },
    });
  });

  it('leaves no entry for a write that changed nothing', async () => {
    const created = await makeCustomer(context, { businessName: 'Noop Ltd' });

    await update(context, {
      objectName: 'customers',
      recordId: String(created.id),
      values: { businessName: 'Noop Ltd' },
    });

    const { entries } = await historyOf(String(created.id));

    expect(entries).toHaveLength(1);
    expect(entries[0]?.action).toBe('created');
  });

  it('records a delete', async () => {
    const created = await makeCustomer(context, { businessName: 'Gone Ltd' });

    await remove(context, {
      objectName: 'customers',
      recordIds: [String(created.id)],
    });

    const { entries } = await historyOf(String(created.id));

    expect(entries.find((entry) => entry.action === 'deleted')).toBeDefined();
  });

  it('reads newest first', async () => {
    const recordId = randomUUID();
    const now = Date.now();

    await db.insert(activityLog).values([
      {
        workspaceId,
        objectName: 'customers',
        recordId,
        action: 'created',
        actorId: context.userId,
        at: new Date(now - 2000),
      },
      {
        workspaceId,
        objectName: 'customers',
        recordId,
        action: 'updated',
        changes: { city: { from: null, to: 'Madang' } },
        actorId: context.userId,
        at: new Date(now - 1000),
      },
      {
        workspaceId,
        objectName: 'customers',
        recordId,
        action: 'updated',
        changes: { city: { from: 'Madang', to: 'Kokopo' } },
        actorId: context.userId,
        at: new Date(now),
      },
    ]);

    const { entries } = await historyOf(recordId);

    expect(entries.map((entry) => entry.action)).toEqual([
      'updated',
      'updated',
      'created',
    ]);
    expect(entries[0]?.changes.city?.to).toBe('Kokopo');
  });

  // One import writes its entries in a single statement, so they share `at` to
  // the millisecond. A cursor carrying only the timestamp walked past the rest
  // of the batch as soon as a page boundary landed inside it.
  it('walks a batch of entries written in the same millisecond', async () => {
    const created = await makeCustomer(context, { businessName: 'Batch Ltd' });
    const recordId = String(created.id);
    const batchSize = 9;

    await recordActivity(
      Array.from({ length: batchSize }, (_, index) => ({
        workspaceId,
        objectName: 'customers',
        recordId,
        action: 'updated' as const,
        changes: { city: { from: null, to: `City ${String(index)}` } },
        actorId: context.userId,
      })),
    );

    const seen: string[] = [];
    let cursor: string | undefined;

    do {
      const page = await listActivity(workspaceId, {
        objectName: 'customers',
        recordId,
        limit: 3,
        cursor,
      });

      seen.push(...page.entries.map((entry) => entry.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);

    // The batch, plus the creation entry.
    expect(seen).toHaveLength(batchSize + 1);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('keeps one workspace"s history out of another"s', async () => {
    const otherWorkspaceId = await createTestWorkspace();
    const theirs = await makeCustomer(writeContextFor(otherWorkspaceId), {
      businessName: 'Their Ltd',
    });

    const { entries } = await listActivity(workspaceId, {
      objectName: 'customers',
      recordId: String(theirs.id),
      limit: 25,
    });

    expect(entries).toEqual([]);

    await dropTestWorkspace(otherWorkspaceId);
  });

  it('refuses a history request for an object that does not exist', async () => {
    await expect(
      listActivity(workspaceId, {
        objectName: 'not-an-object',
        recordId: '8e2b0f3a-2f1f-4f0a-9a6e-1d2c3b4a5f60',
        limit: 25,
      }),
    ).rejects.toThrow(/unknown object/i);
  });
});
