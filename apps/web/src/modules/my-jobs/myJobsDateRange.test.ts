import { describe, expect, it } from 'vitest';
import { myJobsDateRange } from './myJobsDateRange';

describe('My jobs date range', () => {
  it('uses the UTC calendar day across daylight-saving changes', () => {
    expect(myJobsDateRange(new Date('2026-03-29T23:30:00.000Z'))).toEqual({
      from: '2026-03-29',
      to: '2026-06-27',
    });
  });
});
