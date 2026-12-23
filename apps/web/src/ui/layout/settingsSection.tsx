import type { ReactNode } from 'react';

export type SettingsSectionProps = {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
};

/** A titled panel. Every settings block on the page is one of these. */
export const SettingsSection = ({
  title,
  description,
  action,
  children,
}: SettingsSectionProps) => (
  <section className="overflow-hidden rounded-lg border border-border bg-card">
    <header className="flex items-start gap-3 border-b border-border px-4 py-3.5 sm:px-5 sm:py-4">
      <div className="min-w-0 flex-1">
        <h2 className="text-field font-semibold">{title}</h2>
        <p className="mt-1 text-label leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {action}
    </header>
    <div className="px-4 py-4 sm:px-5">{children}</div>
  </section>
);
