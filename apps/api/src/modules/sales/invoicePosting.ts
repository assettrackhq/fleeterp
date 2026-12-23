import { ORPCError } from '@orpc/server';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from '#/db/client';
import { invoice } from '#/db/schema/invoice';
import { recordActivityIn } from '#/metadata/activityService';
import { requirePermission } from '#/metadata/recordGuards';
import { create } from '#/metadata/recordMutationService';
import type { WriteContext } from '#/metadata/recordRules';
import {
  BILLING_NOT_CONFIGURED_MESSAGE,
  loadBillingSnapshot,
} from './billingSnapshot';
import { countLines } from './documents';
import { settleInvoice } from './invoiceBalance';

export type InvoiceResult = {
  invoiceId: string;
  recordNumber: string;
  status: string;
};

/**
 * **Decided, not observed.** The legacy tabs are Unposted, Pending,
 * Posted, Paid and Canceled, and the second audit could read the counts behind
 * each but never run a transition.
 *
 * What posting means here: the invoice stops being a draft. Its lines and its
 * totals are frozen (`modules/sales/rules.ts`), `postedAt` is stamped, and
 * nothing but payment moves it again. There is no ledger in this product yet,
 * so posting writes no journal entry — when one exists, this is the function
 * that writes it, which is the reason posting is an action and not a status
 * field the form can set.
 *
 * Payment is not a transition at all: payments are rows of their own, and
 * `paid` is what they add up to (`invoiceBalance.ts`). Posting is where the
 * balance starts.
 */
const moveInvoice = async (
  context: WriteContext,
  invoiceId: string,
  transition: {
    permission: string;
    action: string;
    from: readonly string[];
    to: string;
    stamp?: Record<string, Date>;
    requiresLines?: boolean;
    requiresBilling?: boolean;
    // The balance starts at the posting: from here on it is what is owed.
    settles?: boolean;
  },
): Promise<InvoiceResult> => {
  requirePermission(context, transition.permission, transition.action);

  const { workspaceId, userId } = context;

  const result = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        id: invoice.id,
        recordNumber: invoice.recordNumber,
        status: invoice.status,
      })
      .from(invoice)
      .where(
        and(
          eq(invoice.workspaceId, workspaceId),
          eq(invoice.id, invoiceId),
          isNull(invoice.deletedAt),
        ),
      )
      .limit(1)
      .for('update');

    if (row === undefined) {
      throw new ORPCError('NOT_FOUND', {
        message: `No invoice with id ${invoiceId}`,
      });
    }

    if (!transition.from.includes(row.status)) {
      throw new ORPCError('CONFLICT', {
        message: `This invoice is ${row.status}; ${transition.action} needs it to be ${transition.from.join(' or ')}.`,
      });
    }

    if (transition.requiresBilling === true) {
      // Inside the posting transaction, before any activity or balance rows:
      // the shared billing precondition is enforced even for API-only callers.
      await loadBillingSnapshot(tx, workspaceId).catch((error: unknown) => {
        if (
          error instanceof ORPCError &&
          error.code === 'PRECONDITION_FAILED'
        ) {
          throw new ORPCError('PRECONDITION_FAILED', {
            message: BILLING_NOT_CONFIGURED_MESSAGE,
            cause: error,
          });
        }
        throw error;
      });
    }

    if (transition.requiresLines === true) {
      if ((await countLines(tx, workspaceId, 'invoices', invoiceId)) === 0) {
        throw new ORPCError('BAD_REQUEST', {
          message: 'An invoice with no lines cannot be posted',
        });
      }
    }

    await tx
      .update(invoice)
      .set({
        status: transition.to as typeof invoice.$inferInsert.status,
        ...transition.stamp,
        updatedBy: userId,
      })
      .where(
        and(eq(invoice.workspaceId, workspaceId), eq(invoice.id, invoiceId)),
      );

    if (transition.settles === true) {
      await settleInvoice(tx, workspaceId, invoiceId);
    }

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName: 'invoices',
        recordId: invoiceId,
        action: 'updated',
        changes: { status: { from: row.status, to: transition.to } },
        actorId: userId,
      },
    ]);

    return row.recordNumber;
  });

  return {
    invoiceId,
    recordNumber: result,
    status: transition.to,
  };
};

export const postInvoice = (
  context: WriteContext,
  invoiceId: string,
): Promise<InvoiceResult> =>
  moveInvoice(context, invoiceId, {
    permission: 'sales.post',
    action: 'post an invoice',
    // `pending` is the legacy tab between drafting and posting — an invoice
    // waiting on someone. Both are states a draft can be posted from.
    from: ['unposted', 'pending'],
    to: 'posted',
    stamp: { postedAt: new Date() },
    requiresBilling: true,
    requiresLines: true,
    settles: true,
  });

/**
 * "Mark paid": a payment for everything the invoice still owes, dated today,
 * written through the payment rules like any other — so it is refused on a
 * draft for the same reason a typed one is, and it can be deleted to undo it.
 */
export const payInvoice = async (
  context: WriteContext,
  invoiceId: string,
): Promise<InvoiceResult> => {
  requirePermission(context, 'sales.pay', 'mark an invoice paid');

  const { workspaceId, userId } = context;

  return db.transaction(async (tx) => {
    await create(
      context,
      { objectName: 'payments', values: { invoiceId } },
      tx,
    );

    const [row] = await tx
      .select({ recordNumber: invoice.recordNumber, status: invoice.status })
      .from(invoice)
      .where(
        and(eq(invoice.workspaceId, workspaceId), eq(invoice.id, invoiceId)),
      )
      .limit(1);

    if (row === undefined) {
      throw new ORPCError('NOT_FOUND', {
        message: `No invoice with id ${invoiceId}`,
      });
    }

    await recordActivityIn(tx, [
      {
        workspaceId,
        objectName: 'invoices',
        recordId: invoiceId,
        action: 'updated',
        changes: { status: { from: 'posted', to: row.status } },
        actorId: userId,
      },
    ]);

    return { invoiceId, recordNumber: row.recordNumber, status: row.status };
  });
};

export const cancelInvoice = (
  context: WriteContext,
  invoiceId: string,
): Promise<InvoiceResult> =>
  moveInvoice(context, invoiceId, {
    permission: 'sales.post',
    action: 'cancel an invoice',
    // A posted invoice is cancelled by a credit note, not by being unsaid.
    from: ['unposted', 'pending'],
    to: 'canceled',
  });
