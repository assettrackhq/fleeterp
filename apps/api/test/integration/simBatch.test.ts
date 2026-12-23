import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { update } from '#/metadata/recordMutationService';
import { list } from '#/metadata/recordService';
import { cancelBatch } from '#/modules/sim-card/batchCancel';
import { postReceive } from '#/modules/sim-card/receivePosting';
import {
  postActivation,
  postDeactivation,
} from '#/modules/sim-card/requestPosting';
import {
  makeActivationBatch,
  makeDeactivationBatch,
  makeProvider,
  makeReceiveBatch,
  makeSimType,
} from '../helpers/fixtures';
import {
  createTestWorkspace,
  dropTestWorkspace,
  writeContextFor,
} from '../helpers/workspace';

describe('SIM batches', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let simTypeId: string;
  let providerId: string;

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);

    const provider = await makeProvider(context);
    providerId = String(provider.id);

    const simType = await makeSimType(context, { providerId });
    simTypeId = String(simType.id);
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const simsOf = async (filters: Parameters<typeof list>[1]['filters'] = []) =>
    list(workspaceId, {
      objectName: 'sim-cards',
      filters,
      sorts: [{ fieldName: 'serialNumber', direction: 'asc' }],
      limit: 200,
    });

  it('computes the total and the end number when the batch is created', async () => {
    const batch = await makeReceiveBatch(context, { simTypeId, providerId });

    expect(batch.total).toEqual({
      amountMicros: 16_500_000 * 5,
      currencyCode: 'PGK',
    });
    expect(batch.batchEndNumber).toBe('P1007152219');
    expect(batch.recordNumber).toBe('TP-SIMRV000001');
  });

  it('posting materialises one numbered SIM per unit', async () => {
    const batch = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '2000000000',
      batchQty: 4,
    });

    const result = await postReceive(context, String(batch.id));

    expect(result).toEqual({ status: 'posted', simCards: 4 });

    const { records } = await simsOf([
      {
        id: 'batch',
        fieldName: 'simCardReceiveId',
        operator: 'isAnyOf',
        value: [String(batch.id)],
      },
    ]);

    expect(records).toHaveLength(4);
    expect(records.map((row) => row.serialNumber)).toEqual([
      'P2000000000',
      'P2000000001',
      'P2000000002',
      'P2000000003',
    ]);
    expect(records.every((row) => row.status === 'blank')).toBe(true);
    // The ICCID is 19 digits and carries the batch's carrier prefix.
    expect(String(records[0]?.iccid)).toMatch(/^89675031\d{11}$/);
    expect(new Set(records.map((row) => row.recordNumber)).size).toBe(4);
  });

  it('refuses to post the same batch twice', async () => {
    const batch = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '3000000000',
      batchQty: 2,
    });

    await postReceive(context, String(batch.id));

    await expect(postReceive(context, String(batch.id))).rejects.toThrow(
      /posted/,
    );
  });

  it('freezes a posted batch against editing', async () => {
    const batch = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '4000000000',
      batchQty: 1,
    });

    await postReceive(context, String(batch.id));

    await expect(
      update(context, {
        objectName: 'sim-card-receives',
        recordId: String(batch.id),
        values: { batchQty: 99 },
      }),
    ).rejects.toThrow(/can no longer be edited/);
  });

  it('refuses to post without the permission', async () => {
    const batch = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '5000000000',
      batchQty: 1,
    });

    const readOnly = writeContextFor(workspaceId, []);

    await expect(postReceive(readOnly, String(batch.id))).rejects.toThrow(
      /may not post/,
    );
  });

  it('refuses to post a batch with no quantity', async () => {
    const batch = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '6000000000',
      batchQty: 0,
    });

    await expect(postReceive(context, String(batch.id))).rejects.toThrow(
      /no quantity/,
    );
  });

  it('activates only the SIMs linked to the batch', async () => {
    const receive = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '7000000000',
      batchQty: 3,
    });

    await postReceive(context, String(receive.id));

    const { records } = await simsOf([
      {
        id: 'batch',
        fieldName: 'simCardReceiveId',
        operator: 'isAnyOf',
        value: [String(receive.id)],
      },
    ]);

    const activation = await makeActivationBatch(context, {
      simTypeId,
      providerId,
    });

    // Joining a batch is an ordinary relation write — the same thing the
    // picker on the SIM does.
    for (const sim of records.slice(0, 2)) {
      await update(context, {
        objectName: 'sim-cards',
        recordId: String(sim.id),
        values: { simCardActivationId: String(activation.id) },
      });
    }

    const result = await postActivation(context, String(activation.id));

    expect(result).toEqual({ status: 'activated', simCards: 2 });

    const after = await simsOf([
      {
        id: 'batch',
        fieldName: 'simCardReceiveId',
        operator: 'isAnyOf',
        value: [String(receive.id)],
      },
    ]);

    expect(after.records.map((row) => row.status)).toEqual([
      'active',
      'active',
      'blank',
    ]);
    expect(after.records[0]?.activatedAt).not.toBeNull();
  });

  it('deactivates the SIMs linked to a deactivation batch', async () => {
    const receive = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '8000000000',
      batchQty: 2,
    });

    await postReceive(context, String(receive.id));

    const { records } = await simsOf([
      {
        id: 'batch',
        fieldName: 'simCardReceiveId',
        operator: 'isAnyOf',
        value: [String(receive.id)],
      },
    ]);

    const activation = await makeActivationBatch(context, {
      simTypeId,
      providerId,
    });
    const deactivation = await makeDeactivationBatch(context, {
      simTypeId,
      providerId,
    });

    for (const sim of records) {
      await update(context, {
        objectName: 'sim-cards',
        recordId: String(sim.id),
        values: {
          simCardActivationId: String(activation.id),
          simCardDeactivationId: String(deactivation.id),
        },
      });
    }

    await postActivation(context, String(activation.id));

    const result = await postDeactivation(context, String(deactivation.id));

    expect(result).toEqual({ status: 'deactivated', simCards: 2 });

    const after = await simsOf([
      {
        id: 'batch',
        fieldName: 'simCardReceiveId',
        operator: 'isAnyOf',
        value: [String(receive.id)],
      },
    ]);

    expect(after.records.every((row) => row.status === 'deactivate')).toBe(
      true,
    );
  });

  it('cancels an unposted batch and refuses to cancel a posted one', async () => {
    const batch = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '9000000000',
      batchQty: 1,
    });

    expect(
      await cancelBatch(context, 'sim-card-receives', String(batch.id)),
    ).toEqual({ status: 'canceled', simCards: 0 });

    const posted = await makeReceiveBatch(context, {
      simTypeId,
      providerId,
      batchStartNumber: '9100000000',
      batchQty: 1,
    });

    await postReceive(context, String(posted.id));

    await expect(
      cancelBatch(context, 'sim-card-receives', String(posted.id)),
    ).rejects.toThrow(/cannot be cancelled/);
  });

  it('cannot post another workspace batch', async () => {
    const otherWorkspaceId = await createTestWorkspace();
    const otherContext = writeContextFor(otherWorkspaceId);
    const otherProvider = await makeProvider(otherContext);
    const otherType = await makeSimType(otherContext, {
      providerId: String(otherProvider.id),
    });
    const theirs = await makeReceiveBatch(otherContext, {
      simTypeId: String(otherType.id),
      providerId: String(otherProvider.id),
    });

    await expect(postReceive(context, String(theirs.id))).rejects.toThrow(
      /No SIM card received with id/,
    );

    await dropTestWorkspace(otherWorkspaceId);
  });
});
