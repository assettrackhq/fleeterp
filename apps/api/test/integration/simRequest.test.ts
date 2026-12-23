import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { renderMailAttachments } from '#/jobs/mailAttachments';
import { update } from '#/metadata/recordMutationService';
import { list } from '#/metadata/recordService';
import { sendBatchRequest } from '#/modules/sim-card/batchMail';
import { postReceive } from '#/modules/sim-card/receivePosting';
import { upsertEmailAccount } from '#/modules/workspace/profileService';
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

// The queue is the boundary: this test is about what gets handed over, not
// about Redis. Mocking it also keeps the suite from opening a connection.
const add = vi.fn();

vi.mock('#/jobs/queues', () => ({ mailQueue: { add } }));

describe('carrier requests', () => {
  let workspaceId: string;
  let context: ReturnType<typeof writeContextFor>;
  let providerId: string;
  let simTypeId: string;
  let simTypeName: string;
  let simIds: string[];
  let sims: Record<string, unknown>[];

  beforeAll(async () => {
    workspaceId = await createTestWorkspace();
    context = writeContextFor(workspaceId);

    const provider = await makeProvider(context, {
      activationEmail: 'activations@digicel.example',
      activationCcEmails: [
        'ops@acme-tracking.example',
        'billing@acme-tracking.example',
      ],
      deactivationEmail: 'deactivations@digicel.example',
    });

    providerId = String(provider.id);
    const simType = await makeSimType(context, { providerId });

    simTypeId = String(simType.id);
    simTypeName = String(simType.name);

    const batch = await makeReceiveBatch(context, {
      providerId,
      simTypeId,
      batchQty: 2,
    });

    await postReceive(context, String(batch.id));

    const { records } = await list(workspaceId, {
      objectName: 'sim-cards',
      filters: [],
      sorts: [{ fieldName: 'serialNumber', direction: 'asc' }],
      limit: 50,
    });

    sims = records;
    simIds = records.map((row) => String(row.id));

    // Activations leave by an account; deactivations, below, have none.
    await upsertEmailAccount(workspaceId, context.userId, {
      type: 'simActivationRequest',
      email: 'sims@acme-tracking.example',
      replyTo: null,
      username: null,
      host: 'smtp.example',
      port: 587,
      encryption: 'tls',
    });
  });

  afterAll(async () => {
    await dropTestWorkspace(workspaceId);
  });

  const activationWith = async (values: Record<string, unknown> = {}) => {
    const batch = await makeActivationBatch(context, {
      providerId,
      simTypeId,
      ...values,
    });

    for (const simId of simIds) {
      await update(context, {
        objectName: 'sim-cards',
        recordId: simId,
        values: { simCardActivationId: String(batch.id) },
      });
    }

    return String(batch.id);
  };

  it('queues the request to the provider and its CC list', async () => {
    add.mockClear();

    const batchId = await activationWith();
    const result = await sendBatchRequest(
      context,
      'sim-card-activations',
      batchId,
    );

    expect(result).toEqual({
      status: 'emailed',
      simCards: 2,
      to: 'activations@digicel.example',
    });

    const [, job] = add.mock.calls[0] ?? [];

    expect(job).toMatchObject({
      workspaceId,
      accountType: 'simActivationRequest',
      to: 'activations@digicel.example',
      cc: ['ops@acme-tracking.example', 'billing@acme-tracking.example'],
      objectName: 'sim-card-activations',
      recordId: batchId,
    });
    // The serials are what the carrier acts on, so they are in the message.
    expect(String(job?.body)).toContain('P1007152215');
  });

  it('attaches the SIMs on the batch as a CSV the carrier can import', async () => {
    add.mockClear();

    const batchId = await activationWith();
    const [onBatch, offBatch] = sims;

    // One SIM leaves the batch, so a list that ignored the batch would show.
    await update(context, {
      objectName: 'sim-cards',
      recordId: String(offBatch?.id),
      values: { simCardActivationId: null },
    });

    await sendBatchRequest(context, 'sim-card-activations', batchId);

    const [, job] = add.mock.calls[0] ?? [];
    const [file] = (await renderMailAttachments(job)) ?? [];

    expect(file?.contentType).toMatch(/^text\/csv/);
    expect(file?.content.toString('utf8').split('\r\n')).toEqual([
      '\uFEFFSerial no.,ICCID,Mobile no.,SIM type',
      `${String(onBatch?.serialNumber)},${String(onBatch?.iccid)},,${simTypeName}`,
    ]);
  });

  it('moves the batch to emailed, and refuses to send it twice', async () => {
    const batchId = await activationWith();

    await sendBatchRequest(context, 'sim-card-activations', batchId);

    const { records } = await list(workspaceId, {
      objectName: 'sim-card-activations',
      filters: [
        { id: 'id', fieldName: 'id', operator: 'isAnyOf', value: [batchId] },
      ],
      sorts: [],
      limit: 1,
    });

    expect(records[0]?.status).toBe('emailed');
    expect(records[0]?.emailedAt).not.toBeNull();

    await expect(
      sendBatchRequest(context, 'sim-card-activations', batchId),
    ).rejects.toThrow(/emailed, not request/);
  });

  it('refuses a request with no account to send it from', async () => {
    const batch = await makeDeactivationBatch(context, { providerId });

    await expect(
      sendBatchRequest(context, 'sim-card-deactivations', String(batch.id)),
    ).rejects.toThrow(/"SIM deactivation request" e-mail account/);
  });

  it('refuses when the provider has no address for this direction', async () => {
    const bare = await makeProvider(context, { name: 'Vodafone' });
    const bareType = await makeSimType(context, {
      name: '100MB Tracking',
      providerId: String(bare.id),
    });
    const batch = await makeActivationBatch(context, {
      providerId: String(bare.id),
      simTypeId: String(bareType.id),
    });

    await expect(
      sendBatchRequest(context, 'sim-card-activations', String(batch.id)),
    ).rejects.toThrow(/no activation e-mail address/);
  });

  it('leaves the batch unsent when the queue refuses the job', async () => {
    const batchId = await activationWith();

    add.mockRejectedValueOnce(new Error('Redis is down'));

    await expect(
      sendBatchRequest(context, 'sim-card-activations', batchId),
    ).rejects.toThrow(/Redis is down/);

    const { records } = await list(workspaceId, {
      objectName: 'sim-card-activations',
      filters: [
        { id: 'id', fieldName: 'id', operator: 'isAnyOf', value: [batchId] },
      ],
      sorts: [],
      limit: 1,
    });

    // The whole point of queueing inside the transaction: a request nothing
    // sent must not read as sent.
    expect(records[0]?.status).toBe('request');
    expect(records[0]?.emailedAt).toBeNull();
  });

  it('refuses without the permission', async () => {
    const batchId = await activationWith();
    const readOnly = writeContextFor(workspaceId, []);

    await expect(
      sendBatchRequest(readOnly, 'sim-card-activations', batchId),
    ).rejects.toThrow(/may not send a carrier request/);
  });
});
