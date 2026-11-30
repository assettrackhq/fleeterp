import { ORPCError } from '@orpc/server';

import type { RecordRuleArgs, RecordRules } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';
import { batchEndNumber } from './iccid';

/**
 * What the three SIM batch documents have in common, as rules:
 *
 *  - the total is the price times the quantity, always, because the batch is
 *    the cost record and a total that can be typed is a total that can lie;
 *  - a batch that has been acted on is frozen. Posting a receive created stock,
 *    mailing a request sent a message to a carrier — editing the quantity
 *    afterwards would make the document disagree with what it caused.
 *
 * The statuses themselves are `isReadOnly` in the catalogue: they move because
 * an action ran, never because a form posted a new value.
 */
const CURRENCY_DEFAULT = 'PGK';

type Money = { amountMicros: number; currencyCode: string };

const asMoney = (value: unknown): Money | null =>
  typeof value === 'object' &&
  value !== null &&
  'amountMicros' in value &&
  typeof value.amountMicros === 'number'
    ? {
        amountMicros: value.amountMicros,
        currencyCode:
          'currencyCode' in value && typeof value.currencyCode === 'string'
            ? value.currencyCode
            : CURRENCY_DEFAULT,
      }
    : null;

const asQuantity = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/** `total = price × qty`, over whichever of the two this write changed. */
const totalOf = (current: AnyRow, values: AnyRow): AnyRow => {
  const touchesPrice = 'price' in values;
  const touchesQty = 'batchQty' in values;

  if (!touchesPrice && !touchesQty) return {};

  const price = asMoney(touchesPrice ? values.price : current.price);
  const quantity = asQuantity(touchesQty ? values.batchQty : current.batchQty);

  if (price === null || quantity === null) return { total: null };

  return {
    total: {
      amountMicros: price.amountMicros * quantity,
      currencyCode: price.currencyCode,
    },
  };
};

const frozen = (
  label: string,
  status: unknown,
  editableStatuses: readonly string[],
): void => {
  if (typeof status !== 'string' || editableStatuses.includes(status)) return;

  throw new ORPCError('CONFLICT', {
    message: `A ${status} ${label} can no longer be edited.`,
  });
};

const receiveRange = (current: AnyRow, values: AnyRow): AnyRow => {
  const read = (name: string): unknown =>
    name in values ? values[name] : current[name];

  const prefix = read('prefix');
  const startNumber = read('batchStartNumber');
  const quantity = asQuantity(read('batchQty'));

  if (
    typeof prefix !== 'string' ||
    typeof startNumber !== 'string' ||
    startNumber === '' ||
    quantity === null ||
    quantity < 1
  ) {
    return { batchEndNumber: null };
  }

  return {
    batchEndNumber: batchEndNumber({ prefix, startNumber, quantity }),
  };
};

export const simCardReceiveRules: RecordRules = {
  beforeCreate: ({ values }: Omit<RecordRuleArgs, 'current'>): AnyRow => ({
    ...totalOf({}, values),
    ...receiveRange({}, values),
  }),
  beforeUpdate: ({ current, values }: RecordRuleArgs): AnyRow => {
    frozen('receive batch', current.status, ['unposted']);

    return { ...totalOf(current, values), ...receiveRange(current, values) };
  },
};

const requestRules = (label: string): RecordRules => ({
  beforeCreate: ({ values }: Omit<RecordRuleArgs, 'current'>): AnyRow =>
    totalOf({}, values),
  beforeUpdate: ({ current, values }: RecordRuleArgs): AnyRow => {
    // A request that has gone to the carrier is the message that was sent.
    frozen(label, current.status, ['request']);

    return totalOf(current, values);
  },
});

export const simCardActivationRules = requestRules('activation batch');
export const simCardDeactivationRules = requestRules('deactivation batch');
