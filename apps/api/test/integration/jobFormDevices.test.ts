import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { organization } from '#/db/schema/auth';
import { invoiceLine } from '#/db/schema/invoice';
import { assetLocation } from '#/db/schema/masterData';
import { taskType } from '#/db/schema/taskType';
import { listActivity } from '#/metadata/activityService';
import { create, remove, update } from '#/metadata/recordMutationService';
import { getById } from '#/metadata/recordService';
import { printRecord } from '#/modules/print/printService';
import { invoiceJobForm } from '#/modules/sales/invoiceJobForm';
import {
  lookupId,
  makeAsset,
  makeAssetName,
  makeCustomer,
  makeJobForm,
  makeSimCard,
} from '../helpers/fixtures';
import { pdfText } from '../helpers/pdfText';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('job form devices', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let customerId: string;
  let assetNameId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    await db.insert(organization).values({
      id: workspaceId,
      name: 'Fleet installation services',
      slug: `devices-${workspaceId}`,
    });
    context = writeContextFor(workspaceId, [
      'jobForm.complete',
      'jobForm.changeStatus',
      'sales.convert',
      'invoices:read',
    ]);
    customerId = String((await makeCustomer(context)).id);
    assetNameId = String((await makeAssetName(context)).id);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
    await db.delete(organization).where(eq(organization.id, workspaceId));
  });

  const newAsset = async (values: Record<string, unknown> = {}) =>
    String(
      (
        await makeAsset(context, {
          assetNameId,
          customerId: values.status === 'in_stock' ? null : customerId,
          ...values,
        })
      ).id,
    );
  const formIdForNewInstallation = async () => {
    const form = await makeJobForm(context, {
      customerId,
      taskTypeId: await lookupId(workspaceId, taskType, 'New Installation'),
      vehicleNo: 'MULTI 82',
    });
    const formId = String(form.id);
    for (const status of ['signed', 'programmed']) {
      await update(context, {
        objectName: 'job-forms',
        recordId: formId,
        values: { status },
      });
    }
    return formId;
  };

  const multiDeviceVisit = async () => {
    const recorderId = await newAsset({
      status: 'in_stock',
      serialNumber: 'REC-MULTI-82',
      imei: '123456789012345',
    });
    const cameraId = await newAsset({
      status: 'in_stock',
      serialNumber: 'CAM-MULTI-82',
    });
    const restorationBay = `Restoration bay ${crypto.randomUUID()}`;
    const restoredStockId = String(
      (
        await create(context, {
          objectName: 'asset-locations',
          values: { name: restorationBay },
        })
      ).id,
    );
    const replacedId = await newAsset({ status: 'installed' });
    await db
      .update(asset)
      .set({ lastStockLocationId: restoredStockId })
      .where(eq(asset.id, replacedId));
    const removedId = await newAsset({ status: 'installed' });
    const simId = String(
      (
        await makeSimCard(context, {
          serialNumber: `SIM-${crypto.randomUUID()}`,
          iccid: '89012600000000000001',
        })
      ).id,
    );
    const formId = await formIdForNewInstallation();

    for (const values of [
      {
        deviceAction: 'install',
        newAssetId: recorderId,
        vehiclePosition: 'Dashboard recorder bay',
        simCardId: simId,
      },
      {
        deviceAction: 'replace',
        oldAssetId: replacedId,
        newAssetId: cameraId,
        vehiclePosition: 'Rear left camera',
      },
      { deviceAction: 'remove', oldAssetId: removedId },
    ]) {
      await create(context, {
        objectName: 'job-form-devices',
        values: { jobFormId: formId, ...values },
      });
    }
    await update(context, {
      objectName: 'job-forms',
      recordId: formId,
      values: { status: 'completed' },
    });

    return {
      formId,
      recorderId,
      cameraId,
      replacedId,
      removedId,
      simId,
      restoredStockId,
    };
  };

  it('updates every device and its history in a multi-device visit', async () => {
    const visit = await multiDeviceVisit();

    expect(
      await getById(workspaceId, 'assets', visit.recorderId),
    ).toMatchObject({
      status: 'installed',
      vehicleRefName: 'MULTI 82',
      vehiclePosition: 'Dashboard recorder bay',
      simCardIccid: '89012600000000000001',
    });
    expect(await getById(workspaceId, 'assets', visit.cameraId)).toMatchObject({
      status: 'installed',
      vehiclePosition: 'Rear left camera',
    });
    for (const assetId of [visit.recorderId, visit.cameraId]) {
      expect(await getById(workspaceId, 'assets', assetId)).toMatchObject({
        assetLocationId: null,
        customerId: { id: customerId },
      });
    }
    expect(
      await getById(workspaceId, 'assets', visit.replacedId),
    ).toMatchObject({
      status: 'in_stock',
      assetLocationId: { id: visit.restoredStockId },
      vehicleRefName: null,
      vehiclePosition: null,
    });
    expect(await getById(workspaceId, 'assets', visit.removedId)).toMatchObject(
      {
        status: 'in_stock',
        assetLocationId: {
          id: await lookupId(workspaceId, assetLocation, 'Unassigned stock'),
        },
        vehicleRefName: null,
        vehiclePosition: null,
      },
    );

    for (const assetId of [
      visit.recorderId,
      visit.cameraId,
      visit.replacedId,
      visit.removedId,
    ]) {
      const history = await listActivity(workspaceId, {
        objectName: 'assets',
        recordId: assetId,
        limit: 10,
      });
      expect(
        history.entries.find((entry) => entry.action === 'updated')?.changes,
      ).toHaveProperty('status');
    }
    expect(await getById(workspaceId, 'sim-cards', visit.simId)).toMatchObject({
      assetId: { id: visit.recorderId },
    });
  });

  it('lists all installed devices on the job invoice', async () => {
    const service = await create(context, {
      objectName: 'products',
      values: {
        name: 'VIDEO INSTALLATION',
        alias: 'VIDEO',
        status: 'active',
        type: 'services',
        uom: 'unit',
        taxable: true,
        price: { amountMicros: 250_000_000, currencyCode: 'PGK' },
      },
    });
    await update(context, {
      objectName: 'task-types',
      recordId: await lookupId(workspaceId, taskType, 'New Installation'),
      values: { billedAsProductId: service.id },
    });
    const visit = await multiDeviceVisit();
    const raised = await invoiceJobForm(context, visit.formId);
    const [line] = await db
      .select({ description: invoiceLine.description })
      .from(invoiceLine)
      .where(
        and(
          eq(invoiceLine.workspaceId, workspaceId),
          eq(invoiceLine.documentId, raised.invoiceId),
        ),
      );

    expect(line?.description).toContain('Installed devices:');
    expect(line?.description).toContain('Serial REC-MULTI-82');
    expect(line?.description).toContain('Serial CAM-MULTI-82');
    expect(line?.description).toContain('IMEI 123456789012345');
    expect(line?.description).toContain('Position Dashboard recorder bay');
    expect(line?.description).toContain('Position Rear left camera');
    expect(line?.description).toContain('SIM 89012600000000000001');
    const text = pdfText(
      (await printRecord(context, 'invoices', raised.invoiceId)).bytes,
    );
    expect(text).toContain('REC-MULTI-82');
    expect(text).toContain('CAM-MULTI-82');
  });

  it('rolls the whole multi-device completion back when one asset fails', async () => {
    const installedId = await newAsset({ status: 'in_stock' });
    const missingId = await newAsset({ status: 'installed' });
    const formId = await formIdForNewInstallation();
    for (const values of [
      { deviceAction: 'install', newAssetId: installedId },
      { deviceAction: 'remove', oldAssetId: missingId },
    ]) {
      await create(context, {
        objectName: 'job-form-devices',
        values: { jobFormId: formId, ...values },
      });
    }
    await remove(context, { objectName: 'assets', recordIds: [missingId] });

    await expect(
      update(context, {
        objectName: 'job-forms',
        recordId: formId,
        values: { status: 'completed' },
      }),
    ).rejects.toThrow(/No asset with id/i);
    expect((await getById(workspaceId, 'job-forms', formId)).status).toBe(
      'programmed',
    );
    expect(await getById(workspaceId, 'assets', installedId)).toMatchObject({
      status: 'in_stock',
    });
  });

  it('validates each replacement has two distinct assets', async () => {
    const formId = String((await makeJobForm(context, { customerId })).id);
    const oldAssetId = await newAsset({ status: 'installed' });
    await expect(
      create(context, {
        objectName: 'job-form-devices',
        values: {
          jobFormId: formId,
          deviceAction: 'replace',
          newAssetId: await newAsset(),
        },
      }),
    ).rejects.toThrow(/needs its old asset/);
    await expect(
      create(context, {
        objectName: 'job-form-devices',
        values: {
          jobFormId: formId,
          deviceAction: 'replace',
          oldAssetId,
          newAssetId: oldAssetId,
        },
      }),
    ).rejects.toThrow(/A replacement needs two different assets/);
  });

  it('cannot change a device once its job form is completed', async () => {
    const formId = await formIdForNewInstallation();
    const form = await getById(workspaceId, 'job-forms', formId);
    const anotherFormId = await formIdForNewInstallation();
    const device = await create(context, {
      objectName: 'job-form-devices',
      values: {
        jobFormId: formId,
        deviceAction: 'install',
        newAssetId: await newAsset(),
      },
    });
    await update(context, {
      objectName: 'job-forms',
      recordId: String(form.id),
      values: { status: 'completed' },
    });
    await expect(
      update(context, {
        objectName: 'job-form-devices',
        recordId: String(device.id),
        values: { jobFormId: anotherFormId },
      }),
    ).rejects.toThrow(/completed job form/);
    await expect(
      create(context, {
        objectName: 'job-form-devices',
        values: {
          jobFormId: formId,
          deviceAction: 'install',
          newAssetId: await newAsset(),
        },
      }),
    ).rejects.toThrow(/completed job form/);
  });
});
