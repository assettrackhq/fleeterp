import { describe, expect, it } from 'vitest';
import { updateJsonChecklist } from './jsonChecklist';

describe('updateJsonChecklist', () => {
  it('changes a boolean without dropping assignment or other JSON', () => {
    expect(
      updateJsonChecklist(
        {
          assigneeIds: ['member-1', 'member-2'],
          checklist: { tyres: false, lights: true },
          internalNote: 'kept',
        },
        'tyres',
        true,
      ),
    ).toEqual({
      assigneeIds: ['member-1', 'member-2'],
      checklist: { tyres: true, lights: true },
      internalNote: 'kept',
    });
  });

  it('updates the job form flat checklist without nesting or losing readings', () => {
    expect(
      updateJsonChecklist(
        { tyres: false, lights: true, mileage: 42000 },
        'tyres',
        true,
      ),
    ).toEqual({ tyres: true, lights: true, mileage: 42000 });
  });

  it('starts a checklist on the first phone edit', () => {
    expect(updateJsonChecklist(null, 'signatureCollected', true)).toEqual({
      checklist: { signatureCollected: true },
    });
  });
});
