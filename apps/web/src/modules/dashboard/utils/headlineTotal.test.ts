import type { ObjectBreakdown } from '@fleeterp/contracts';
import { describe, expect, it } from 'vitest';

import { headlineTotal } from './headlineTotal';

const jobForms: ObjectBreakdown = {
  objectName: 'job-forms',
  label: 'Job forms',
  icon: 'ClipboardList',
  total: 180,
  statuses: [
    { value: 'prepared', label: 'Prepared', tone: 'pending', count: 27 },
    { value: 'signed', label: 'Signed', tone: 'progress', count: 23 },
    { value: 'programmed', label: 'Programmed', tone: 'progress', count: 18 },
    { value: 'completed', label: 'Completed', tone: 'done', count: 112 },
  ],
};

describe('headlineTotal', () => {
  it('adds the statuses that make up one question', () => {
    expect(headlineTotal(jobForms, ['prepared', 'signed', 'programmed'])).toBe(
      68,
    );
  });

  it('counts one status on its own', () => {
    expect(headlineTotal(jobForms, ['completed'])).toBe(112);
  });

  it('ignores a status this object does not have', () => {
    expect(headlineTotal(jobForms, ['completed', 'disposed'])).toBe(112);
    expect(headlineTotal(jobForms, [])).toBe(0);
  });
});
