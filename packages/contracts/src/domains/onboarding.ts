import { z } from 'zod';

export const ONBOARDING_STEP_KEYS = [
  'company',
  'billing',
  'branding',
  'email',
  'products',
  'customer',
] as const;

export const onboardingStepKeySchema = z.enum(ONBOARDING_STEP_KEYS);

export const onboardingStepSchema = z.object({
  key: onboardingStepKeySchema,
  isDone: z.boolean(),
});

export const onboardingSchema = z.object({
  steps: z.array(onboardingStepSchema).length(ONBOARDING_STEP_KEYS.length),
});

export type OnboardingStepKey = z.infer<typeof onboardingStepKeySchema>;
export type OnboardingStep = z.infer<typeof onboardingStepSchema>;
export type Onboarding = z.infer<typeof onboardingSchema>;
