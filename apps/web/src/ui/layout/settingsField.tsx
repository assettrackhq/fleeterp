import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Label } from '@/ui/input/label';

export type SettingsFieldProps = {
  label: string;
  htmlFor: string;
  hint?: string;
  span?: 'single' | 'full';
  children: ReactNode;
};

export const SettingsField = ({
  label,
  htmlFor,
  hint,
  span = 'single',
  children,
}: SettingsFieldProps) => (
  <div className={cn('space-y-2', span === 'full' && 'sm:col-span-2')}>
    <Label htmlFor={htmlFor}>{label}</Label>
    {children}
    {hint !== undefined && (
      <p className="text-label leading-relaxed text-muted-foreground">{hint}</p>
    )}
  </div>
);
