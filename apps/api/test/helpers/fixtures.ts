import { and, eq } from 'drizzle-orm';

import { db } from '#/db/client';
import { assetLocation, assetType, priceLevel } from '#/db/schema/masterData';
import { taskType } from '#/db/schema/taskType';
import { create } from '#/metadata/recordMutationService';
import type { WriteContext } from '#/metadata/recordRules';

type AnyRow = Record<string, unknown>;

/** A row `seedLookups` wrote for the workspace, by the name it gave it. */
export const lookupId = async (
  workspaceId: string,
  table:
    | typeof priceLevel
    | typeof assetType
    | typeof assetLocation
    | typeof taskType,
  name: string,
): Promise<string> => {
  const [row] = await db
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.workspaceId, workspaceId), eq(table.name, name)))
    .limit(1);

  if (row === undefined) throw new Error(`No lookup row named "${name}"`);

  return row.id;
};

export const priceLevelId = (workspaceId: string, name: string) =>
  lookupId(workspaceId, priceLevel, name);

/**
 * The minimum valid record for each object, in one place: a test that has to
 * restate every required field to create a customer is a test that breaks when
 * a field is added, for a reason that has nothing to do with what it asserts.
 */
export const makeCustomer = (
  context: WriteContext,
  values: AnyRow = {},
): Promise<AnyRow> =>
  create(context, {
    objectName: 'customers',
    values: {
      businessName: 'Test Customer Ltd',
      status: 'active',
      isReseller: 'no',
      referredBy: 'none',
      paymentTerm: 26,
      gst: true,
      ...values,
    },
  });

export const makeAssetName = (
  context: WriteContext,
  values: AnyRow = {},
): Promise<AnyRow> =>
  create(context, {
    objectName: 'asset-names',
    values: { name: 'Atrack AL300', ...values },
  });

export const makeAsset = async (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'assets',
    values: {
      assetTypeId: await lookupId(
        context.workspaceId,
        assetType,
        'Standard Tracker',
      ),
      status: 'installed',
      ...(values.status === 'in_stock'
        ? {
            customerId: undefined,
            customerDivisionId: undefined,
            vehicleRefName: undefined,
            assetLocationId: await lookupId(
              context.workspaceId,
              assetLocation,
              'Unassigned stock',
            ),
          }
        : {}),
      ...values,
    },
  });

export const makeDivision = (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'customer-divisions',
    values: { name: 'POM Depot', ...values },
  });

export const makeProvider = (
  context: WriteContext,
  values: AnyRow = {},
): Promise<AnyRow> =>
  create(context, {
    objectName: 'sim-card-providers',
    values: { name: 'Digicel', ...values },
  });

export const makeSimType = (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'sim-card-types',
    values: { name: '50MB Tracking', ...values },
  });

export const makeJobForm = async (
  context: WriteContext,
  values: AnyRow = {},
): Promise<AnyRow> =>
  create(context, {
    objectName: 'job-forms',
    values: {
      type: 'tracking',
      status: 'prepared',
      taskTypeId: await lookupId(
        context.workspaceId,
        taskType,
        'New Installation',
      ),
      // A DATE field is a calendar day on the wire, not an instant.
      jobDate: new Date().toISOString().slice(0, 10),
      transmission: 'na',
      ...values,
    },
  });

export const makeSimCard = (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'sim-cards',
    values: { status: 'blank', ...values },
  });

export const makeReceiveBatch = (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'sim-card-receives',
    values: {
      name: 'DIGICEL DELIVERY',
      prefix: 'P',
      batchStartNumber: '1007152215',
      batchQty: 5,
      price: { amountMicros: 16_500_000, currencyCode: 'PGK' },
      ...values,
    },
  });

export const makeActivationBatch = (
  context: WriteContext,
  values: AnyRow = {},
): Promise<AnyRow> =>
  create(context, {
    objectName: 'sim-card-activations',
    values: {
      name: 'REQUEST FOR ACTIVATION',
      batchQty: 3,
      price: { amountMicros: 16_500_000, currencyCode: 'PGK' },
      ...values,
    },
  });

export const makeDeactivationBatch = (
  context: WriteContext,
  values: AnyRow = {},
): Promise<AnyRow> =>
  create(context, {
    objectName: 'sim-card-deactivations',
    values: {
      name: 'REQUEST FOR DEACTIVATION',
      batchQty: 2,
      price: { amountMicros: 16_500_000, currencyCode: 'PGK' },
      ...values,
    },
  });

/** DATE fields take an ISO calendar date, which is what the forms send. */
const today = (): string => new Date().toISOString().slice(0, 10);

/**
 * The sales documents. Each one is the smallest record its catalogue accepts,
 * so a test states only the thing it is about — the price on a line, the status
 * on a document.
 */
export const makeProduct = (
  context: WriteContext,
  values: AnyRow = {},
): Promise<AnyRow> =>
  create(context, {
    objectName: 'products',
    values: {
      name: 'TELTONIKA FMB920',
      alias: 'TB920',
      status: 'active',
      type: 'normal',
      uom: 'unit',
      taxable: true,
      // The default level's price; every other level is a `product-prices` row.
      price: { amountMicros: 400_000_000, currencyCode: 'PGK' },
      ...values,
    },
  });

export const makeQuotation = (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'quotations',
    values: { status: 'open', quoteDate: today(), ...values },
  });

export const makeInvoice = (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'invoices',
    values: { invoiceDate: today(), ...values },
  });

export const makeContract = (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'contracts',
    values: {
      name: 'CONTRACT 001',
      status: 'active',
      startDate: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
      ...values,
    },
  });

export const makeSubscription = (
  context: WriteContext,
  values: AnyRow,
): Promise<AnyRow> =>
  create(context, {
    objectName: 'subscriptions',
    values: {
      name: 'MONTHLY SUBSCRIPTION',
      status: 'active',
      party: 'customer',
      interval: 'monthly',
      nextRunAt: today(),
      ...values,
    },
  });

export const makeLine = (
  context: WriteContext,
  objectName: string,
  values: AnyRow,
): Promise<AnyRow> => create(context, { objectName, values });
