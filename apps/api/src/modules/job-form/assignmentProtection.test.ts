import { describe, expect, it } from 'vitest';
import { preserveAssignmentIds } from './assignmentProtection';

const context = {
  workspaceId: 'workspace',
  userId: 'technician',
  permissions: new Set([
    'jobForm.myJobs',
    'jobForm.changeStatus',
    'job-forms:read',
    'job-forms:update',
  ]),
};

describe('preserveAssignmentIds', () => {
  it('keeps all stored details when a technician sends a redacted edit', () => {
    const current = {
      internalNote: 'dispatcher only',
      privateAmountMicros: 900_000,
      legacyChecklist: { diagnostic: true },
      assigneeIds: ['3ea02edd-626b-4eff-b588-08d79dd3bd0e'],
    };
    expect(
      preserveAssignmentIds(current, { checklist: { stairs: true } }, context),
    ).toEqual({ ...current, checklist: { stairs: true } });
  });

  it('keeps generic administrator edits replaceable, without forged assignments', () => {
    expect(
      preserveAssignmentIds(undefined, { technicianNotes: 'corrected' }),
    ).toEqual({
      technicianNotes: 'corrected',
    });
  });
});
