import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { payment } from '#/db/schema/payment';
import { listActivity } from '#/metadata/activityService';
import { update } from '#/metadata/recordMutationService';
import { getById } from '#/metadata/recordService';
import { payInvoice, postInvoice } from '#/modules/sales/invoicePosting';
import {
  makeCustomer,
  makeInvoice,
  makeLine,
  makeProduct,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

const installFailureTrigger = async (condition: ReturnType<typeof sql>) => {
  await db.execute(sql`
    create or replace function fail_activity_history_issue_76()
    returns trigger language plpgsql as $$
    begin
      if ${condition} then
        raise exception 'forced activity history failure';
      end if;
      return new;
    end;
    $$;
  `);
  await db.execute(sql`
    drop trigger if exists reject_activity_history_issue_76 on activity_log
  `);
  await db.execute(sql`
    create trigger reject_activity_history_issue_76
    before insert on activity_log
    for each row execute function fail_activity_history_issue_76()
  `);
};

const removeFailureTrigger = async () => {
  await db.execute(sql`
    drop trigger if exists reject_activity_history_issue_76 on activity_log
  `);
  await db.execute(sql`
    drop function if exists fail_activity_history_issue_76()
  `);
};

const expectHistoryFailure = async (operation: Promise<unknown>) => {
  await expect(operation).rejects.toMatchObject({
    message: expect.stringContaining('insert into "activity_log"'),
    cause: expect.objectContaining({
      message: expect.stringContaining('forced activity history failure'),
    }),
  });
};

describe('activity history transaction', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  it('rolls back the update when its history write fails', async () => {
    const created = await makeCustomer(context, {
      businessName: 'Atomic Ltd',
      city: 'Before',
    });
    const recordId = String(created.id);

    await installFailureTrigger(
      sql`new.changes -> 'city' ->> 'to' = 'force history failure issue 76'`,
    );

    try {
      await expectHistoryFailure(
        update(context, {
          objectName: 'customers',
          recordId,
          values: { city: 'force history failure issue 76' },
        }),
      );

      expect((await getById(workspaceId, 'customers', recordId))?.city).toBe(
        'Before',
      );
      const { entries } = await listActivity(workspaceId, {
        objectName: 'customers',
        recordId,
        limit: 25,
      });
      expect(entries).toHaveLength(1);
    } finally {
      await removeFailureTrigger();
    }
  });

  it('rolls back payment and settlement when invoice history fails', async () => {
    const [product, customer] = await Promise.all([
      makeProduct(context),
      makeCustomer(context),
    ]);
    const created = await makeInvoice(context, { customerId: customer.id });
    const recordId = String(created.id);
    await makeLine(context, 'invoice-lines', {
      documentId: recordId,
      productId: product.id,
      quantity: 2,
    });
    await postInvoice(context, recordId);
    const beforePayment = await getById(workspaceId, 'invoices', recordId);

    // Function bodies cannot use bind parameters. Escape this database-issued
    // UUID as a literal so only this test's real paid-history entry is blocked.
    const recordIdLiteral = sql.raw(`'${recordId.replaceAll("'", "''")}'`);
    await installFailureTrigger(
      sql`new.object_name = 'invoices'
        and new.record_id = ${recordIdLiteral}::uuid
        and new.changes -> 'status' ->> 'to' = 'paid'`,
    );

    try {
      await expectHistoryFailure(payInvoice(context, recordId));

      expect(await getById(workspaceId, 'invoices', recordId)).toEqual(
        beforePayment,
      );
      expect(
        await db
          .select({ deletedAt: payment.deletedAt })
          .from(payment)
          .where(
            and(
              eq(payment.workspaceId, workspaceId),
              eq(payment.invoiceId, recordId),
            ),
          ),
      ).toEqual([]);
      const { entries } = await listActivity(workspaceId, {
        objectName: 'invoices',
        recordId,
        limit: 25,
      });
      expect(entries.length).toBeGreaterThan(0);
      expect(entries.some(({ changes }) => changes.status?.to === 'paid')).toBe(
        false,
      );
    } finally {
      await removeFailureTrigger();
    }
  });
});
