import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type OnboardingVisibilityStore = {
  isDismissed: boolean;
  dismiss: () => void;
};

/**
 * Hiding advice is a per-browser layout preference, like the theme. Progress
 * is never stored here: every step is derived from the workspace on each load.
 */
export const useOnboardingVisibilityStore = create<OnboardingVisibilityStore>()(
  persist(
    (set) => ({
      isDismissed: false,
      dismiss: () => set({ isDismissed: true }),
    }),
    {
      name: 'fleeterp-dashboard-onboarding',
      partialize: ({ isDismissed }) => ({ isDismissed }),
    },
  ),
);
