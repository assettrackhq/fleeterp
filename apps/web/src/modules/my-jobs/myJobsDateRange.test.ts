import { describe, expect, it } from 'vitest';
import { myJobsDateRange } from './myJobsDateRange';

describe('My jobs date range', () => {
  it('uses the workspace calendar across UTC and daylight-saving boundaries', () => {
    expect(
      myJobsDateRange(new Date('2026-03-28T23:30:00.000Z'), 'Asia/Nicosia'),
    ).toEqual({ from: '2026-03-29', to: '2026-06-27' });
    expect(
      myJobsDateRange(new Date('2026-03-29T20:30:00.000Z'), 'Asia/Nicosia'),
    ).toEqual({ from: '2026-03-29', to: '2026-06-27' });
    expect(
      myJobsDateRange(new Date('2026-03-29T23:30:00.000Z'), 'Asia/Nicosia'),
    ).toEqual({ from: '2026-03-30', to: '2026-06-28' });
  });
});
