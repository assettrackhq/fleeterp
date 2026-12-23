import { ORPCError } from '@orpc/server';
import type { RecordRules } from '#/metadata/recordRules';
import type { AnyRow } from '#/metadata/row';
import { applyCompletion, requireCompletable } from './completion';

/**
 * The job form lifecycle:
 *
 *   prepared → signed → programmed → completed
 *
 * Backwards moves are allowed one step, because a form signed by mistake has to
 * be correctable; skipping forward is not, because each step means something
 * physical happened — a client signed, a device was programmed.
 */
const TRANSITIONS: Record<string, readonly string[]> = {
  prepared: ['signed'],
  signed: ['programmed', 'prepared'],
  programmed: ['completed', 'signed'],
  // A completed form is the record of what was installed and billed.
  completed: [],
};

// `completed` is the transition that accepts the work, so it is a permission of
// its own — the legacy system already filters it out of the options payload for
// the support role rather than merely hiding it in the UI.
const permissionFor = (status: string): string =>
  status === 'completed' ? 'jobForm.complete' : 'jobForm.changeStatus';

const requireOpen = (status: unknown): void => {
  if (status === 'completed') {
    throw new ORPCError('CONFLICT', {
      message:
        'A completed job form is a closed record. Reopen it by raising a new form.',
      data: { field: 'status' },
    });
  }
};

export const jobFormRules: RecordRules = {
  // Completion is a transition, and what it does to the asset happens on the
  // way there — a form written straight into `completed` would skip both.
  beforeCreate: ({ values }) => {
    if (values.status === 'completed') {
      throw new ORPCError('BAD_REQUEST', {
        message:
          'A job form is completed by moving it there once the work is done',
        data: { field: 'status' },
      });
    }

    return {};
  },

  beforeUpdate: async ({ current, values, context, tx }) => {
    const from = String(current.status ?? 'prepared');

    requireOpen(current.status);

    const next = values.status;

    if (typeof next !== 'string' || next === from) return {};

    if (!context.permissions.has(permissionFor(next))) {
      throw new ORPCError('FORBIDDEN', {
        message: `You may not move a job form to ${next}`,
        data: { field: 'status' },
      });
    }

    if (!TRANSITIONS[from]?.includes(next)) {
      throw new ORPCError('BAD_REQUEST', {
        message: `A ${from} job form cannot move straight to ${next}`,
        data: { field: 'status' },
      });
    }

    if (next !== 'completed') return {};

    await requireCompletable(tx, context.workspaceId, {
      ...current,
      ...values,
    });

    return { completedAt: new Date() } satisfies AnyRow;
  },

  beforeDelete: ({ current }) => requireOpen(current.status),

  // A completed form is closed to creates, edits and deletes, so a live row
  // that leaves a write `completed` is one this write just completed.
  afterWrite: async ({ tx, rows, context }) => {
    for (const row of rows) {
      if (row.status === 'completed' && row.deletedAt === null) {
        await applyCompletion(tx, context, row);
      }
    }
  },
};
