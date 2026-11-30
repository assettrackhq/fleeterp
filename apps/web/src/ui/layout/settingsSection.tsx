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
  <section className="rounded-lg border border-border bg-card">
    <header className="flex items-start gap-4 border-b border-border px-5 py-4">
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </header>
    <div className="px-5 py-4">{children}</div>
  </section>
);
