import { randomUUID } from 'node:crypto';

import { inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { organization, user } from '#/db/schema/auth';
import { notification } from '#/db/schema/notification';
import { taskType } from '#/db/schema/taskType';
import { reportMailFailure } from '#/jobs/mailFailure';
import { update } from '#/metadata/recordMutationService';
import { createMember } from '#/modules/member/memberService';
import {
  dismissNotifications,
  type FeedOwner,
  listNotifications,
  markNotificationsRead,
} from '#/modules/notification/notificationService';
import { notify } from '#/modules/notification/notify';
import {
  lookupId,
  makeAsset,
  makeAssetName,
  makeCustomer,
  makeJobForm,
  makeProduct,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const run = randomUUID().slice(0, 8);
const emailOf = (name: string) => `${name}-${run}@notifications.test`;

describe('notifications', () => {
  let workspaceId: string;
  let admin: FeedOwner;
  let accountant: FeedOwner;
  let technician: FeedOwner;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    await db
      .insert(organization)
      .values({ id: workspaceId, name: 'Notifications', slug: `n-${run}` });

    const member = async (name: string, roleKey: string) => ({
      workspaceId,
      userId: (
        await createMember(workspaceId, {
          name,
          email: emailOf(name),
          password: `${name}-password`,
          roleKeys: [roleKey],
        })
      ).userId,
    });

    admin = await member('ada', 'admin');
    accountant = await member('bea', 'accounting');
    technician = await member('tom', 'technician');
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
    await db
      .delete(user)
      .where(
        inArray(user.email, [emailOf('ada'), emailOf('bea'), emailOf('tom')]),
      );
    await db
      .delete(organization)
      .where(inArray(organization.id, [workspaceId]));
  });

  const feed = (owner: FeedOwner, limit = 20) =>
    listNotifications(owner, { limit });

  it('tells whoever can invoice a completed job form, but not whoever completed it', async () => {
    // Admin holds sales.convert too, and is the one who completes it.
    const context = { ...writeContextFor(workspaceId), userId: admin.userId };
    const service = await makeProduct(context, { alias: 'SVC' });
    const serviceCheck = await lookupId(workspaceId, taskType, 'Service Check');

    await update(context, {
      objectName: 'task-types',
      recordId: serviceCheck,
      values: { billedAsProductId: service.id },
    });

    const customerId = String((await makeCustomer(context)).id);
    const asset = await makeAsset(context, {
      customerId,
      assetNameId: String((await makeAssetName(context)).id),
      status: 'installed',
    });
    const form = await makeJobForm(context, {
      customerId,
      taskTypeId: serviceCheck,
      vehicleNo: 'PNG 4455',
      oldAssetId: asset.id,
    });

    for (const status of ['signed', 'programmed', 'completed']) {
      await update(context, {
        objectName: 'job-forms',
        recordId: String(form.id),
        values: { status },
      });
    }

    const { items, unreadCount } = await feed(accountant);

    expect(unreadCount).toBe(1);
    expect(items[0]).toMatchObject({
      kind: 'jobFormCompleted',
      title: `${String(form.recordNumber)} is ready to invoice`,
      body: 'Service Check — PNG 4455',
      link: { objectName: 'job-forms', recordId: form.id },
      isRead: false,
    });
    expect((await feed(admin)).items).toEqual([]);
    // Nor anyone who cannot invoice it.
    expect((await feed(technician)).items).toEqual([]);

    await dismissNotifications(accountant, {});
  });

  it('tells whoever queued a mail once its last attempt fails', async () => {
    const job = (attemptsMade: number) => ({
      attemptsMade,
      opts: { attempts: 3 },
      data: {
        workspaceId,
        accountType: 'invoice' as const,
        to: 'accounts@customer.test',
        cc: [],
        subject: 'Invoice TP-INV000001',
        body: '',
        objectName: 'invoices',
        recordId: randomUUID(),
        requestedBy: accountant.userId,
      },
    });
    const refused = new Error('550 mailbox unavailable');

    // Still being retried: not news yet.
    await reportMailFailure(job(2), refused);
    expect((await feed(accountant)).items).toEqual([]);

    await reportMailFailure(job(3), refused);
    expect((await feed(accountant)).items).toEqual([
      expect.objectContaining({
        kind: 'mailFailed',
        title: 'The e-mail to accounts@customer.test was not sent',
        body: 'Invoice TP-INV000001. The mail server said: 550 mailbox unavailable',
      }),
    ]);

    await dismissNotifications(accountant, {});
  });

  it('pages its own feed newest first, and reads and clears only its own', async () => {
    const now = Date.now();
    await db.insert(notification).values(
      ['first', 'second', 'third'].map((title, index) => ({
        workspaceId,
        recipientId: accountant.userId,
        kind: 'invoicesRaised' as const,
        title,
        createdAt: new Date(now - (2 - index) * 1000),
      })),
    );
    await notify(db, workspaceId, [technician.userId], {
      kind: 'invoicesRaised',
      title: 'not yours',
    });

    const first = await feed(accountant, 2);
    const second = await listNotifications(accountant, {
      limit: 2,
      cursor: first.nextCursor ?? '',
    });

    expect(first.items.map((item) => item.title)).toEqual(['third', 'second']);
    expect(second.items.map((item) => item.title)).toEqual(['first']);
    expect(first.unreadCount).toBe(3);
    // The same person in another workspace has another feed.
    expect(
      (await feed({ ...accountant, workspaceId: randomUUID() })).items,
    ).toEqual([]);

    const third = first.items[0]?.id ?? '';

    expect(await markNotificationsRead(accountant, { ids: [third] })).toEqual({
      count: 1,
    });
    expect((await feed(accountant)).unreadCount).toBe(2);
    expect(await markNotificationsRead(accountant, {})).toEqual({ count: 2 });

    // Someone else's id is not the caller's to clear.
    const theirs = (await feed(technician)).items[0]?.id ?? '';

    expect(await dismissNotifications(accountant, { ids: [theirs] })).toEqual({
      count: 0,
    });
    expect(await dismissNotifications(accountant, {})).toEqual({ count: 3 });
    expect((await feed(technician)).items).toHaveLength(1);
  });
});
