import type { Onboarding } from '@fleeterp/contracts';
import { Link } from '@tanstack/react-router';
import { CheckIcon, CircleIcon, XIcon } from 'lucide-react';
import { Button } from '@/ui/input/button';
import { useOnboardingVisibilityStore } from '../stores/useOnboardingVisibilityStore';
import { ONBOARDING_STEP_CONTENT } from '../utils/onboardingStepContent';
import { DashboardCard } from './DashboardCard';

export type OnboardingChecklistProps = {
  onboarding: Onboarding;
};

export const OnboardingChecklist = ({
  onboarding,
}: OnboardingChecklistProps) => {
  const isDismissed = useOnboardingVisibilityStore(
    (state) => state.isDismissed,
  );
  const dismiss = useOnboardingVisibilityStore((state) => state.dismiss);
  const doneCount = onboarding.steps.filter((step) => step.isDone).length;

  if (isDismissed || doneCount === onboarding.steps.length) return null;

  return (
    <DashboardCard
      action={
        <Button
          aria-label="Hide setup checklist"
          onClick={dismiss}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <XIcon />
        </Button>
      }
      icon="ListChecks"
      title="Finish setting up your company"
    >
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {doneCount} of {onboarding.steps.length} complete. Each step is
          checked against your workspace.
        </p>
        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {onboarding.steps.map((step) => {
            const content = ONBOARDING_STEP_CONTENT[step.key];
            const linkProps =
              content.to === '/settings'
                ? { to: content.to, search: content.search }
                : {
                    to: content.to,
                    params: { objectSlug: content.objectSlug },
                  };

            return (
              <li key={step.key}>
                <Link
                  {...linkProps}
                  className="flex h-full items-start gap-3 rounded-md border border-border p-3 transition-colors hover:bg-muted"
                >
                  {step.isDone ? (
                    <CheckIcon
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-tone-done"
                    />
                  ) : (
                    <CircleIcon
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {content.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {content.description}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {step.isDone ? 'Done' : 'To do'}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </DashboardCard>
  );
};
