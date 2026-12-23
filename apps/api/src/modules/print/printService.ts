import {
  type EmailDocument,
  type EmailDocumentResult,
  isPrintableObject,
  PRINTABLE_OBJECTS,
  type PrintableObjectName,
  recordPermission,
} from '@fleeterp/contracts';
import { ORPCError } from '@orpc/server';

import { requireReadableRecord } from '#/metadata/readScope';
import { requirePermission } from '#/metadata/recordGuards';
import type { WriteContext } from '#/metadata/recordRules';
import { requireEmailAccount } from '#/modules/workspace/profileService';
import type { RenderedDocument } from './printLayout';
import { PRINT_LAYOUTS } from './printLayouts';

/**
 * Who may print what. Reading the record is always required — a PDF is the
 * record, laid out — and a layout can ask for more: a job form's print is a
 * verb of its own in the legacy permission list (`job-forms.print`).
 */
const printableFor = (
  context: WriteContext,
  objectName: string,
): PrintableObjectName => {
  if (!isPrintableObject(objectName)) {
    throw new ORPCError('NOT_FOUND', {
      message: `There is no printed form of ${objectName}`,
    });
  }

  requirePermission(
    context,
    recordPermission(objectName, 'read'),
    `read ${objectName}`,
  );

  const { printPermission } = PRINTABLE_OBJECTS[objectName];

  if (printPermission !== null) {
    requirePermission(context, printPermission, `print ${objectName}`);
  }

  return objectName;
};

export const printRecord = async (
  context: WriteContext,
  objectName: string,
  recordId: string,
): Promise<RenderedDocument> => {
  const printable = printableFor(context, objectName);
  if (objectName === 'job-forms') {
    await requireReadableRecord(context, objectName, recordId);
  }
  return PRINT_LAYOUTS[printable].render(context.workspaceId, recordId);
};

/**
 * The same render with no caller to check — for the mail worker, which runs
 * as nobody and renders what a person was already allowed to send.
 */
export const renderDocument = async (
  workspaceId: string,
  objectName: string,
  recordId: string,
): Promise<RenderedDocument> => {
  if (!isPrintableObject(objectName)) {
    throw new Error(`There is no printed form of ${objectName}`);
  }

  return PRINT_LAYOUTS[objectName].render(workspaceId, recordId);
};

/**
 * Sends the printed document to the customer, through the workspace's SMTP
 * account for that kind of document.
 *
 * The message is queued, not sent: the worker renders the PDF and attaches it
 * (jobs/worker.ts), so the request answers as soon as the job is accepted and
 * a slow mail server holds up nobody. The address defaults to the customer's;
 * one typed into the dialog wins, because the person paying is not always the
 * person on the account.
 */
export const emailDocument = async (
  context: WriteContext,
  input: EmailDocument,
): Promise<EmailDocumentResult> => {
  const objectName = printableFor(context, input.objectName);
  if (objectName === 'job-forms') {
    await requireReadableRecord(context, objectName, input.recordId);
  }
  const { emailAccount, emailPermission } = PRINTABLE_OBJECTS[objectName];

  requirePermission(context, emailPermission, 'e-mail this document');

  const { workspaceId } = context;
  const envelope = await PRINT_LAYOUTS[objectName].envelope(
    workspaceId,
    input.recordId,
  );
  const to = input.to ?? envelope.recipient;

  if (to === null || to === '') {
    throw new ORPCError('BAD_REQUEST', {
      message: 'The customer has no e-mail address. Enter one to send it to.',
    });
  }

  await requireEmailAccount(workspaceId, emailAccount);

  // Imported here: constructing the queue opens a Redis connection, and
  // printing — the rest of this module — must not need one.
  const { mailQueue } = await import('#/jobs/queues');
  const { recordId } = input;

  await mailQueue.add(`${objectName}:${recordId}`, {
    workspaceId,
    accountType: emailAccount,
    to,
    cc: [],
    subject: envelope.subject,
    body: envelope.body,
    objectName,
    recordId,
    attachment: { kind: 'document' },
    requestedBy: context.userId,
  });

  return { to, recordNumber: envelope.recordNumber };
};
