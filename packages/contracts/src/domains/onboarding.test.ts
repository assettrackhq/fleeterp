import { describe, expect, it } from 'vitest';
import { ONBOARDING_STEP_KEYS, onboardingSchema } from './onboarding';

describe('onboardingSchema', () => {
  it('keeps server-derived progress for all six setup steps', () => {
    const value = {
      steps: ONBOARDING_STEP_KEYS.map((key, index) => ({
        key,
        isDone: index < 3,
      })),
    };

    expect(onboardingSchema.parse(value)).toEqual(value);
    expect(value.steps.filter((step) => step.isDone)).toHaveLength(3);
  });

  it('rejects an incomplete step list', () => {
    expect(
      onboardingSchema.safeParse({
        steps: [{ key: 'company', isDone: true }],
      }).success,
    ).toBe(false);
  });

  it('rejects a client-only completion flag in place of a known step', () => {
    expect(
      onboardingSchema.safeParse({
        steps: [
          ...ONBOARDING_STEP_KEYS.slice(0, -1).map((key) => ({
            key,
            isDone: false,
          })),
          { key: 'dismissed', isDone: true },
        ],
      }).success,
    ).toBe(false);
  });
});
