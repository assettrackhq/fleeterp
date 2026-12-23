import { describe, expect, it } from 'vitest';
import { useOnboardingVisibilityStore } from './useOnboardingVisibilityStore';

describe('onboarding visibility', () => {
  it('starts visible and stays dismissible', () => {
    expect(useOnboardingVisibilityStore.getInitialState().isDismissed).toBe(
      false,
    );

    useOnboardingVisibilityStore.getState().dismiss();

    expect(useOnboardingVisibilityStore.getState().isDismissed).toBe(true);
  });
});
