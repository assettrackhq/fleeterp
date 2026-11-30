import {
  BanIcon,
  MailIcon,
  PackageCheckIcon,
  SignalIcon,
  SignalZeroIcon,
} from 'lucide-react';
import { client } from '@/lib/orpc';
import type { ObjectAction } from './objectActions';

const simCards = (count: number): string =>
  `${count} SIM ${count === 1 ? 'card' : 'cards'}`;

const cancelBatch = (
  objectName:
    | 'sim-card-receives'
    | 'sim-card-activations'
    | 'sim-card-deactivations',
  openStatuses: readonly string[],
): ObjectAction => ({
  key: 'cancel',
  label: 'Cancel batch',
  icon: BanIcon,
  permission: 'simCard.post',
  variant: 'outline',
  isAvailable: (record) => openStatuses.includes(String(record.status)),
  run: async (recordId) => {
    await client.simCards.cancelBatch({ objectName, batchId: recordId });

    return 'Batch cancelled';
  },
});

const sendRequest = (
  objectName: 'sim-card-activations' | 'sim-card-deactivations',
): ObjectAction => ({
  key: 'send',
  label: 'Send to carrier',
  icon: MailIcon,
  permission: 'simCard.sendRequest',
  variant: 'outline',
  isAvailable: (record) => record.status === 'request',
  run: async (recordId) => {
    const result = await client.simCards.sendRequest({
      objectName,
      batchId: recordId,
    });

    return `Request queued to ${result.to}`;
  },
});

/** The three SIM batch documents: post, mail to the carrier, cancel. */
export const SIM_CARD_ACTIONS: Record<string, ObjectAction[]> = {
  'sim-card-receives': [
    {
      key: 'post',
      label: 'Post batch',
      icon: PackageCheckIcon,
      permission: 'simCard.post',
      isAvailable: (record) => record.status === 'unposted',
      run: async (recordId) => {
        const result = await client.simCards.postReceive({ batchId: recordId });

        return `${simCards(result.simCards)} added to stock`;
      },
    },
    cancelBatch('sim-card-receives', ['unposted']),
  ],
  'sim-card-activations': [
    {
      key: 'post',
      label: 'Mark activated',
      icon: SignalIcon,
      permission: 'simCard.post',
      isAvailable: (record) =>
        record.status === 'request' || record.status === 'emailed',
      run: async (recordId) => {
        const result = await client.simCards.postActivation({
          batchId: recordId,
        });

        return `${simCards(result.simCards)} activated`;
      },
    },
    sendRequest('sim-card-activations'),
    cancelBatch('sim-card-activations', ['request', 'emailed']),
  ],
  'sim-card-deactivations': [
    {
      key: 'post',
      label: 'Mark deactivated',
      icon: SignalZeroIcon,
      permission: 'simCard.post',
      isAvailable: (record) =>
        record.status === 'request' || record.status === 'emailed',
      run: async (recordId) => {
        const result = await client.simCards.postDeactivation({
          batchId: recordId,
        });

        return `${simCards(result.simCards)} deactivated`;
      },
    },
    sendRequest('sim-card-deactivations'),
    cancelBatch('sim-card-deactivations', ['request', 'emailed']),
  ],
};
