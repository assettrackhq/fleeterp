import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { invoice } from '#/db/schema/invoice';
import { taskType } from '#/db/schema/taskType';
import { listActivity } from '#/metadata/activityService';
import { create, remove, update } from '#/metadata/recordMutationService';
import { getById } from '#/metadata/recordService';
import { invoiceJobForm } from '#/modules/sales/invoiceJobForm';
import {
  lookupId,
  makeAsset,
  makeAssetName,
  makeCustomer,
  makeJobForm,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('completing a job form', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let customerId: string;
  let assetNameId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);
    customerId = String((await makeCustomer(context)).id);
    assetNameId = String((await makeAssetName(context)).id);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const newAsset = async (values: Record<string, unknown> = {}) =>
    String(
      (
        await makeAsset(context, {
          assetNameId,
          customerId: values.status === 'installed' ? customerId : null,
          status: 'in_stock',
          ...values,
        })
      ).id,
    );

  const task = (name: string) => lookupId(workspaceId, taskType, name);

  /** A form of this task, walked to `programmed` and then completed. */
  const complete = async (name: string, values: Record<string, unknown>) => {
    const form = await makeJobForm(context, {
      customerId,
      taskTypeId: await task(name),
      vehicleNo: 'PNG 4455',
      ...values,
    });
    const recordId = String(form.id);

    for (const status of ['signed', 'programmed', 'completed']) {
      await update(context, {
        objectName: 'job-forms',
        recordId,
        values: { status },
      });
    }

    return recordId;
  };

  const assetRow = (id: string) => getById(workspaceId, 'assets', id);

  it('fits the new asset to the vehicle and takes the one it replaces off', async () => {
    const oldAssetId = await newAsset({
      status: 'installed',
      vehicleRefName: 'PNG 4455',
    });
    const newAssetId = await newAsset();

    const formId = await complete('New Installation', {
      oldAssetId,
      newAssetId,
    });

    expect(await assetRow(newAssetId)).toMatchObject({
      status: 'installed',
      vehicleRefName: 'PNG 4455',
      customerId: { id: customerId },
    });
    expect((await assetRow(newAssetId)).installedAt).not.toBeNull();
    const removed = await assetRow(oldAssetId);

    expect(removed).toMatchObject({
      status: 'in_stock',
      vehicleRefName: null,
    });
    // Off its vehicle the asset has no name, and the form still says which
    // one came off: by its number.
    expect(
      (await getById(workspaceId, 'job-forms', formId)).oldAssetId,
    ).toMatchObject({ label: removed.recordNumber });

    // The asset's history says what the completion changed.
    const history = await listActivity(workspaceId, {
      objectName: 'assets',
      recordId: newAssetId,
      limit: 10,
    });

    expect(
      history.entries.find((entry) => entry.action === 'updated')?.changes,
    ).toHaveProperty('status');
  });

  it('stamps a service and changes nothing else', async () => {
    const assetId = await newAsset({
      status: 'installed',
      vehicleRefName: 'X1',
    });

    await complete('Service Check', { oldAssetId: assetId });

    expect(await assetRow(assetId)).toMatchObject({
      status: 'installed',
      vehicleRefName: 'X1',
    });
    expect((await assetRow(assetId)).lastServiceAt).not.toBeNull();
  });

  it('refuses to complete an installation with no new asset', async () => {
    await expect(complete('New Installation', {})).rejects.toThrow(
      /completed against the new asset/,
    );
  });

  it('leaves the form uncompleted when its asset cannot be written', async () => {
    const assetId = await newAsset();
    const form = await makeJobForm(context, {
      customerId,
      taskTypeId: await task('Removal'),
      oldAssetId: assetId,
    });
    const recordId = String(form.id);

    for (const status of ['signed', 'programmed']) {
      await update(context, {
        objectName: 'job-forms',
        recordId,
        values: { status },
      });
    }
    await remove(context, { objectName: 'assets', recordIds: [assetId] });

    await expect(
      update(context, {
        objectName: 'job-forms',
        recordId,
        values: { status: 'completed' },
      }),
    ).rejects.toThrow(/No asset with id/i);
    expect((await getById(workspaceId, 'job-forms', recordId)).status).toBe(
      'programmed',
    );
  });

  it('cannot be created already completed', async () => {
    await expect(
      makeJobForm(context, { customerId, status: 'completed' }),
    ).rejects.toThrow(/moving it there/);
  });

  it('completes only once when two completion requests race', async () => {
    const form = await makeJobForm(context, {
      customerId,
      taskTypeId: await task('Service Check'),
      oldAssetId: await newAsset({ status: 'installed' }),
    });
    const recordId = String(form.id);

    for (const status of ['signed', 'programmed']) {
      await update(context, {
        objectName: 'job-forms',
        recordId,
        values: { status },
      });
    }

    const attempts = await Promise.allSettled([
      update(context, {
        objectName: 'job-forms',
        recordId,
        values: { status: 'completed' },
      }),
      update(context, {
        objectName: 'job-forms',
        recordId,
        values: { status: 'completed' },
      }),
    ]);

    expect(
      attempts.filter(({ status }) => status === 'fulfilled'),
    ).toHaveLength(1);
  });

  it('invoices a completed form once, as its task type service', async () => {
    const service = await create(context, {
      objectName: 'products',
      values: {
        name: 'SERVICE CHECK',
        alias: 'SVC',
        status: 'active',
        type: 'services',
        uom: 'unit',
        taxable: true,
        price: { amountMicros: 176_000_000, currencyCode: 'PGK' },
      },
    });

    await update(context, {
      objectName: 'task-types',
      recordId: await task('Service Check'),
      values: { billedAsProductId: service.id },
    });

    const assetId = await newAsset({ status: 'installed' });
    const formId = await complete('Service Check', { oldAssetId: assetId });
    const attempts = await Promise.allSettled([
      invoiceJobForm(context, formId),
      invoiceJobForm(context, formId),
    ]);
    const raised = attempts.find(({ status }) => status === 'fulfilled');

    expect(
      attempts.filter(({ status }) => status === 'fulfilled'),
    ).toHaveLength(1);
    expect(raised?.status).toBe('fulfilled');
    if (raised?.status !== 'fulfilled')
      throw new Error('No invoice was raised');

    const raisedInvoice = await getById(
      workspaceId,
      'invoices',
      raised.value.invoiceId,
    );

    expect(raised.value.lines).toBe(1);
    expect(raisedInvoice).toMatchObject({
      status: 'unposted',
      jobFormId: { id: formId },
      // 176.00 and 10% GST.
      total: { amountMicros: 193_600_000, currencyCode: 'PGK' },
    });
    const invoices = await db
      .select({ id: invoice.id })
      .from(invoice)
      .where(
        and(
          eq(invoice.workspaceId, workspaceId),
          eq(invoice.jobFormId, formId),
          isNull(invoice.deletedAt),
        ),
      );
    expect(invoices).toHaveLength(1);
  });

  it('invoices a legacy form without device rows', async () => {
    const formId = await complete('Service Check', {
      oldAssetId: await newAsset({ status: 'installed' }),
    });
    const result = await invoiceJobForm(context, formId);
    const raised = await getById(workspaceId, 'invoices', result.invoiceId);
    expect(raised.status).toBe('unposted');
  });

  it('refuses to invoice a form before its work is completed', async () => {
    const form = await makeJobForm(context, { customerId });

    await expect(invoiceJobForm(context, String(form.id))).rejects.toThrow(
      /once its work is completed/,
    );
  });
});
