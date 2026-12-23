import { ORPCError } from '@orpc/server';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { simCardProvider } from '#/db/schema/masterData';
import { simCard } from '#/db/schema/simCard';
import type { MailAttachment } from '#/jobs/queues';
import { recordActivityIn } from '#/metadata/activityService';
import {
  requirePermission,
  requireRecord,
  requireStatus,
  updateRecord,
} from '#/metadata/recordGuards';
import type { WriteContext } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';
import { requireEmailAccount } from '#/modules/workspace/profileService';

const asEmailList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : [];

/**
 * Where a carrier request goes: the provider's address for this direction, plus
 * its CC list. A provider with no address for the direction being requested is
 * the one failure worth naming — the batch is otherwise ready to send.
 */
const recipientsFor = (
  provider:
    | {
        activationEmail: string | null;
        deactivationEmail: string | null;
        activationCcEmails: unknown;
        deactivationCcEmails: unknown;
      }
    | undefined,
  isActivation: boolean,
): { to: string; cc: string[] } => {
  const to = isActivation
    ? provider?.activationEmail
    : provider?.deactivationEmail;

  if (provider === undefined || to === null || to === undefined || to === '') {
    throw new ORPCError('BAD_REQUEST', {
      message: `The provider on this batch has no ${isActivation ? 'activation' : 'deactivation'} e-mail address`,
      data: { field: 'providerId' },
    });
  }

  return {
    to,
    cc: asEmailList(
      isActivation
        ? provider.activationCcEmails
        : provider.deactivationCcEmails,
    ),
  };
};

/**
 * note: the batch and its SIMs as plain text, and the same SIMs as a CSV
 * attachment (`simListAttachment`) for the carrier's system to import. What the
 * carrier's form actually requires is unspecified — no sent message was
 * observable under the audit account — so this states the facts rather than
 * imitating a template nobody has seen. Once it is known, only these two
 * change.
 */
const carrierMessage = (
  row: AnyRow,
  sims: { serialNumber: string; iccid: string | null }[],
): string =>
  [
    `${String(row.name)} (${String(row.recordNumber)})`,
    `${sims.length} SIM ${sims.length === 1 ? 'card' : 'cards'}, also attached as a CSV:`,
    '',
    ...sims.map((sim) => `${sim.serialNumber}\t${sim.iccid ?? ''}`),
  ].join('\n');

// The SIM list as the export button would give it, built by the worker when
// the mail goes. Columns a carrier identifies a SIM by, and the plan it is on.
const simListAttachment = (
  batchFieldName: 'simCardActivationId' | 'simCardDeactivationId',
  batchId: string,
): MailAttachment => ({
  kind: 'records',
  query: {
    objectName: 'sim-cards',
    format: 'csv',
    fieldNames: ['serialNumber', 'iccid', 'msisdn', 'simTypeId'],
    filters: [
      {
        id: 'batch',
        fieldName: batchFieldName,
        operator: 'isAnyOf',
        value: [batchId],
      },
    ],
    sorts: [{ fieldName: 'serialNumber', direction: 'asc' }],
  },
});

/**
 * Hands a carrier request to the mail queue and records that it went.
 *
 * The addresses are the provider's — `activation_email` plus its CC list, which
 * is exactly what the legacy `send-email` action uses — and the SMTP account is
 * the workspace's `simActivationRequest` or `simDeactivationRequest`.
 *
 * What the message says and carries is `carrierMessage` and
 * `simListAttachment` above, and the gap they stand in for is recorded there.
 */
export const sendBatchRequest = async (
  context: WriteContext,
  objectName: 'sim-card-activations' | 'sim-card-deactivations',
  batchId: string,
): Promise<{ status: string; simCards: number; to: string }> => {
  requirePermission(context, 'simCard.sendRequest', 'send a carrier request');

  const { workspaceId, userId } = context;
  const isActivation = objectName === 'sim-card-activations';

  await requireEmailAccount(
    workspaceId,
    isActivation ? 'simActivationRequest' : 'simDeactivationRequest',
  );

  const prepared = await db.transaction(async (tx) => {
    const { object, row } = await requireRecord(
      tx,
      workspaceId,
      objectName,
      batchId,
    );

    requireStatus(row, ['request'], 'batch');

    const [provider] = await tx
      .select()
      .from(simCardProvider)
      .where(
        and(
          eq(simCardProvider.workspaceId, workspaceId),
          eq(simCardProvider.id, String(row.providerId)),
        ),
      )
      .limit(1);

    const { to, cc } = recipientsFor(provider, isActivation);

    const batchFieldName = isActivation
      ? 'simCardActivationId'
      : 'simCardDeactivationId';
    const sims = await tx
      .select({ serialNumber: simCard.serialNumber, iccid: simCard.iccid })
      .from(simCard)
      .where(
        and(
          eq(simCard.workspaceId, workspaceId),
          eq(simCard[batchFieldName], batchId),
          isNull(simCard.deletedAt),
        ),
      )
      .orderBy(simCard.serialNumber);

    // Imported here rather than at the top of the file: constructing a queue
    // opens a Redis connection, and posting a batch — which the rest of this
    // module does — must not need one.
    const { mailQueue } = await import('#/jobs/queues');

    // Queued before the status is written, and inside the transaction: if the
    // queue is unreachable the batch stays `request` and the user can try
    // again. The other order marks a request sent that nothing ever sent.
    await mailQueue.add(`${objectName}:${batchId}`, {
      workspaceId,
      accountType: isActivation
        ? 'simActivationRequest'
        : 'simDeactivationRequest',
      to,
      cc,
      subject: `${String(row.name)} — ${String(row.recordNumber)}`,
      body: carrierMessage(row, sims),
      attachment: simListAttachment(batchFieldName, batchId),
      objectName,
      recordId: batchId,
      requestedBy: userId,
    });

    await updateRecord(tx, workspaceId, object, batchId, {
      status: 'emailed',
      emailedAt: new Date(),
      updatedBy: userId,
    });

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName,
        recordId: batchId,
        action: 'updated',
        changes: { status: { from: 'request', to: 'emailed' } },
        actorId: userId,
      },
    ]);

    return { to, simCards: sims.length };
  });

  return {
    status: 'emailed',
    simCards: prepared.simCards,
    to: prepared.to,
  };
};
