import { describe, expect, it } from 'vitest';

import { assetStatusFromLegacy } from './assetStatus';

describe('asset status migration', () => {
  it('maps every legacy status without losing its physical meaning', () => {
    expect(assetStatusFromLegacy('active', true)).toBe('installed');
    expect(assetStatusFromLegacy('idle', true)).toBe('installed');
    expect(assetStatusFromLegacy('damage', false)).toBe('under_repair');
    expect(assetStatusFromLegacy('lost', false)).toBe('lost');
    expect(assetStatusFromLegacy('disposed', false)).toBe('disposed');
  });

  it('keeps a nonactive customer device out of stock', () => {
    expect(assetStatusFromLegacy('nonactive', true)).toBe('installed');
    expect(assetStatusFromLegacy('nonactive', false)).toBe('in_stock');
  });
});
