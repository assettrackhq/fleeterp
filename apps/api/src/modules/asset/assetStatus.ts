import type { SelectOptionTone } from '@fleeterp/contracts';

export const ASSET_STATUSES = [
  'in_stock',
  'installed',
  'under_repair',
  'lost',
  'disposed',
] as const;

export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_STATUS_META = {
  status: {
    label: 'Status',
    nullable: false,
    default: 'installed',
    options: [
      { value: 'in_stock', label: 'In stock', tone: 'pending' },
      { value: 'installed', label: 'Installed', tone: 'active' },
      { value: 'under_repair', label: 'Under repair', tone: 'progress' },
      { value: 'lost', label: 'Lost', tone: 'danger' },
      { value: 'disposed', label: 'Disposed', tone: 'archived' },
    ] satisfies Array<{
      value: string;
      label: string;
      tone: SelectOptionTone;
    }>,
  },
};

export type LegacyAssetStatus =
  'active' | 'nonactive' | 'idle' | 'damage' | 'lost' | 'disposed';

/**
 * Migration 0040 keeps an inactive customer's device installed. Calling it
 * stock would also break the stock ownership invariant; the old value alone
 * cannot distinguish those two physical states.
 */
export const assetStatusFromLegacy = (
  status: LegacyAssetStatus,
  hasCustomer: boolean,
): AssetStatus => {
  switch (status) {
    case 'active':
    case 'idle':
      return 'installed';
    case 'nonactive':
      return hasCustomer ? 'installed' : 'in_stock';
    case 'damage':
      return 'under_repair';
    case 'lost':
      return 'lost';
    case 'disposed':
      return 'disposed';
  }
};
