import { ORPCError } from '@orpc/server';

import type { RecordRules } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';

const hasText = (value: unknown): boolean =>
  typeof value === 'string' && value.trim() !== '';

/** Stock must name its bin and must not still belong to an installation. */
export const assertAssetLifecycle = (record: AnyRow): void => {
  if (record.status !== 'in_stock') return;

  if (typeof record.assetLocationId !== 'string') {
    throw new ORPCError('BAD_REQUEST', {
      message: 'A device in stock needs a storage location.',
      data: { field: 'assetLocationId' },
    });
  }

  if (
    record.customerId !== null ||
    record.customerDivisionId !== null ||
    hasText(record.vehicleRefName)
  ) {
    throw new ORPCError('BAD_REQUEST', {
      message: 'A device in stock cannot have a customer or vehicle.',
      data: { field: 'customerId' },
    });
  }
};

const stockLocationValue = (record: AnyRow): AnyRow =>
  record.status === 'in_stock'
    ? { lastStockLocationId: record.assetLocationId }
    : {};

export const assetRules: RecordRules = {
  beforeCreate: ({ values }) => {
    assertAssetLifecycle(values);
    return stockLocationValue(values);
  },
  beforeUpdate: ({ current, values }) => {
    assertAssetLifecycle({ ...current, ...values });
    return stockLocationValue({ ...current, ...values });
  },
};
