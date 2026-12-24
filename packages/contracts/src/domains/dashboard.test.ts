import { describe, expect, it } from 'vitest';
import { dashboardSchema } from './dashboard';

describe('dashboardSchema', () => {
  it('requires setup-completion booleans for every member', () => {
    expect(
      dashboardSchema.safeParse({
        onboarding: null,
        breakdowns: [],
        installsByMonth: [],
        topCustomers: [],
        recentActivity: [],
      }).success,
    ).toBe(false);
  });
});
