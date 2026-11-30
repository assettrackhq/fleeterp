import { describe, expect, it } from 'vitest';

import {
  type AssetAction,
  assetChangesFor,
  type CompletedForm,
} from './assetWriteBack';

const doneAt = new Date('2026-09-20T03:00:00Z');
const form: CompletedForm = {
  customerId: 'customer',
  vehicleNo: 'PNG 123',
  oldAssetId: 'old',
  newAssetId: 'new',
  doneAt,
};
const fitted = {
  status: 'active',
  customerId: 'customer',
  vehicleRefName: 'PNG 123',
  installedAt: doneAt,
};
const removed = { status: 'nonactive', vehicleRefName: null };

describe('what completing a job form does to its assets', () => {
  it.each<[AssetAction, Partial<CompletedForm>, unknown]>([
    // A swap: the new device goes on, the one it replaces comes off.
    [
      'install',
      {},
      [
        { assetId: 'new', values: fitted },
        { assetId: 'old', values: removed },
      ],
    ],
    ['install', { oldAssetId: null }, [{ assetId: 'new', values: fitted }]],
    // The old asset is the one moved or put back; the new stands in for it.
    ['transfer', {}, [{ assetId: 'old', values: fitted }]],
    ['reinstall', { oldAssetId: null }, [{ assetId: 'new', values: fitted }]],
    ['service', {}, [{ assetId: 'old', values: { lastServiceAt: doneAt } }]],
    ['remove', {}, [{ assetId: 'old', values: removed }]],
    ['none', {}, []],
  ])('%s %o', (action, overrides, expected) => {
    expect(assetChangesFor(action, { ...form, ...overrides })).toEqual(
      expected,
    );
  });
});
