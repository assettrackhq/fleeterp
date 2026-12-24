import { ORPCError } from '@orpc/server';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { creditNote } from '#/db/schema/creditNote';
import {
  type ActivityWrite,
  recordActivityIn,
} from '#/metadata/activityService';
import { requirePermission } from '#/metadata/recordGuards';
import type { WriteContext } from '#/metadata/recordRules';
import { creditableInvoice } from './creditNotes';
import { countLines } from './documents';
import { settleInvoice } from './invoiceBalance';
import { requireOpen } from './lineRules';
import { asMoney, money } from './money';

export type PostedCreditNote = {
  creditNoteId: string;
  recordNumber: string;
  status: string;
};

/**
 * Posting freezes the credit note and takes its total off the invoice. It
 * cannot take back more than the invoice still owes — that would leave the
 * customer holding a credit, which nothing here can hold.
 */
export const postCreditNote = async (
  context: WriteContext,
  creditNoteId: string,
): Promise<PostedCreditNote> => {
  requirePermission(context, 'sales.post', 'post a credit note');

  const { workspaceId, userId } = context;

  const result = await db.transaction(async (tx) => {
    const [note] = await tx
      .select({
        recordNumber: creditNote.recordNumber,
        status: creditNote.status,
        invoiceId: creditNote.invoiceId,
        total: creditNote.total,
        currencyCode: creditNote.currencyCode,
      })
      .from(creditNote)
      .where(
        and(
          eq(creditNote.workspaceId, workspaceId),
          eq(creditNote.id, creditNoteId),
          isNull(creditNote.deletedAt),
        ),
      )
      .limit(1)
      .for('update');

    if (note === undefined) {
      throw new ORPCError('NOT_FOUND', {
        message: `No credit note with id ${creditNoteId}`,
      });
    }

    requireOpen('credit-notes', note.status);

    if (
      (await countLines(tx, workspaceId, 'credit-notes', creditNoteId)) === 0
    ) {
      throw new ORPCError('BAD_REQUEST', {
        message: 'A credit note with no lines cannot be posted',
      });
    }

    const target = await creditableInvoice(tx, workspaceId, note.invoiceId);
    const credited = asMoney(note.total) ?? money(0, note.currencyCode);

    if (credited.amountMicros > target.balanceDue.amountMicros) {
      throw new ORPCError('CONFLICT', {
        message: `This credit note takes back more than ${target.recordNumber} still owes.`,
      });
    }

    await tx
      .update(creditNote)
      .set({ status: 'posted', postedAt: new Date(), updatedBy: userId })
      .where(
        and(
          eq(creditNote.workspaceId, workspaceId),
          eq(creditNote.id, creditNoteId),
        ),
      );

    const settlement = await settleInvoice(tx, workspaceId, note.invoiceId);

    const entries: ActivityWrite[] = [
      {
        workspaceId,
        objectName: 'credit-notes',
        recordId: creditNoteId,
        action: 'updated',
        changes: { status: { from: 'draft', to: 'posted' } },
        actorId: userId,
      },
    ];

    if (settlement !== null && settlement.from !== settlement.to) {
      entries.push({
        workspaceId,
        objectName: 'invoices',
        recordId: note.invoiceId,
        action: 'updated',
        changes: { status: { from: settlement.from, to: settlement.to } },
        actorId: userId,
      });
    }

    await recordActivityIn(tx, entries);

    return { note, settlement };
  });

  return {
    creditNoteId,
    recordNumber: result.note.recordNumber,
    status: 'posted',
  };
};
