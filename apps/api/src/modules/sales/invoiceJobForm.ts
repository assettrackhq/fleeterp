import { ORPCError } from '@orpc/server';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { asset } from '#/db/schema/asset';
import { invoice } from '#/db/schema/invoice';
import { jobForm } from '#/db/schema/jobForm';
import { product } from '#/db/schema/product';
import { taskType } from '#/db/schema/taskType';
import { requirePermission } from '#/metadata/recordGuards';
import type { Tx } from '#/metadata/recordNumbering';
import type { WriteContext } from '#/metadata/recordRules';
import {
  jobDeviceDescription,
  loadJobDevices,
} from '#/modules/job-form/devices';
import { loadBillingSnapshot } from './billingSnapshot';
import { multiply } from './money';
import { contractRates, levelPrices, lineLevel, priceFor } from './pricing';
import { type RaisedInvoice, raiseInvoice } from './raiseInvoice';
import { totalsOf } from './totals';

const requireCompletedForm = async (
  tx: Tx,
  workspaceId: string,
  jobFormId: string,
) => {
  const [form] = await tx
    .select()
    .from(jobForm)
    .where(
      and(
        eq(jobForm.workspaceId, workspaceId),
        eq(jobForm.id, jobFormId),
        isNull(jobForm.deletedAt),
      ),
    )
    .limit(1)
    .for('update');

  if (form === undefined) {
    throw new ORPCError('NOT_FOUND', {
      message: `No job form with id ${jobFormId}`,
    });
  }

  if (form.status !== 'completed') {
    throw new ORPCError('CONFLICT', {
      message: `A job form is invoiced once its work is completed, not while it is ${form.status}.`,
    });
  }

  const [existing] = await tx
    .select({ recordNumber: invoice.recordNumber })
    .from(invoice)
    .where(
      and(
        eq(invoice.workspaceId, workspaceId),
        eq(invoice.jobFormId, jobFormId),
        isNull(invoice.deletedAt),
      ),
    )
    .limit(1);

  if (existing !== undefined) {
    throw new ORPCError('CONFLICT', {
      message: `This job form was already invoiced as ${existing.recordNumber}.`,
    });
  }

  const { customerId } = form;

  if (customerId === null) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'A job form with no customer has nobody to invoice.',
      data: { field: 'customerId' },
    });
  }

  return { ...form, customerId };
};

/** The task's name and the service product it is billed as. */
const billedService = async (
  tx: Tx,
  workspaceId: string,
  taskTypeId: string,
) => {
  const [row] = await tx
    .select({ task: taskType.name, service: product })
    .from(taskType)
    .leftJoin(product, eq(taskType.billedAsProductId, product.id))
    .where(
      and(eq(taskType.workspaceId, workspaceId), eq(taskType.id, taskTypeId)),
    )
    .limit(1);

  if (row?.service === null || row?.service === undefined) {
    throw new ORPCError('BAD_REQUEST', {
      message: `The ${row?.task ?? 'job form'} task type is not billed as any product. Choose one on the task type first.`,
    });
  }

  return { task: row.task, service: row.service };
};

/**
 * **Decided, not observed.** A completed job form is invoiced as
 * one line: its task type's service product (`billedAsProductId`), priced for
 * the customer the way a line added by hand would be — the contract rate,
 * else their level's price, else the product's own. The hardware, if any was
 * sold rather than supplied under a contract, is added to the draft by hand:
 * nothing on the form says whether the device was sold.
 *
 * The legacy invoice carries `job_form_id`, so the link is observed; what it
 * copies is not. As with a quotation, a form is invoiced once, and the
 * invoice is raised unposted.
 */
export const invoiceJobForm = async (
  context: WriteContext,
  jobFormId: string,
): Promise<RaisedInvoice> => {
  requirePermission(context, 'sales.convert', 'invoice a job form');

  const { workspaceId } = context;

  return db.transaction(async (tx) => {
    const form = await requireCompletedForm(tx, workspaceId, jobFormId);
    const { task, service } = await billedService(
      tx,
      workspaceId,
      form.taskTypeId,
    );
    const devices = await loadJobDevices(tx, workspaceId, jobFormId);
    const installed = devices.filter(
      (device) =>
        device.deviceAction !== 'remove' && device.newAssetId !== null,
    );
    const assetId =
      installed[0]?.newAssetId ?? form.newAssetId ?? form.oldAssetId;
    const [fittedAsset] =
      assetId === null || installed.length > 0
        ? []
        : await tx
            .select({ assetTypeId: asset.assetTypeId })
            .from(asset)
            .where(
              and(eq(asset.workspaceId, workspaceId), eq(asset.id, assetId)),
            )
            .limit(1);

    const priceLevelId = await lineLevel(
      tx,
      workspaceId,
      form.customerId,
      undefined,
    );
    const unitPrice = priceFor(service, priceLevelId, {
      contract: await contractRates(tx, workspaceId, form.customerId),
      levels: await levelPrices(tx, workspaceId, [service.id]),
    });
    const amount = unitPrice === null ? null : multiply(unitPrice, 1);
    const vehicle = form.vehicleNo ?? form.recordNumber;
    const fittedAssetTypeId =
      installed[0]?.newAssetTypeId ?? fittedAsset?.assetTypeId ?? null;
    const deviceList = installed.map(jobDeviceDescription).join('\n');
    const description = `${service.name} — ${vehicle}`;
    const terms = await loadBillingSnapshot(tx, workspaceId);

    return raiseInvoice(tx, context, {
      invoiceDate: new Date(),
      header: {
        customerId: form.customerId,
        divisionId: null,
        jobFormId,
        name: task.toUpperCase(),
        description: `${task.toUpperCase()} — ${vehicle} (${form.recordNumber})`,
        ...terms,
        ...totalsOf([{ amount, taxable: service.taxable === true }], terms),
      },
      lines: [
        {
          position: 0,
          productId: service.id,
          description:
            deviceList === ''
              ? description
              : `${description}\nInstalled devices:\n${deviceList}`,
          assetTypeId: fittedAssetTypeId,
          priceLevelId,
          unitPrice,
          uom: service.uom,
          quantity: 1,
          amount,
        },
      ],
    });
  });
};
