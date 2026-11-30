import type { SelectOptionTone } from '@fleeterp/contracts';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * The only place a tone becomes a colour.
 *
 * The API sends `tone: 'active'`; nothing over the wire is ever a CSS class.
 * A server that ships "bg-green-700 dark:bg-green-600/10" as data turns every
 * restyle into a data migration.
 */
const TONE_CLASS: Record<SelectOptionTone, string> = {
  active: 'text-tone-active bg-tone-active/10 border-tone-active/20',
  done: 'text-tone-done bg-tone-done/10 border-tone-done/20',
  progress: 'text-tone-progress bg-tone-progress/10 border-tone-progress/20',
  pending: 'text-tone-pending bg-tone-pending/10 border-tone-pending/20',
  danger: 'text-tone-danger bg-tone-danger/10 border-tone-danger/20',
  inactive: 'text-tone-inactive bg-tone-inactive/10 border-tone-inactive/20',
  archived: 'text-tone-archived bg-tone-archived/10 border-tone-archived/20',
  neutral: 'text-tone-neutral bg-tone-neutral/10 border-tone-neutral/20',
};

export type ToneBadgeProps = {
  tone: SelectOptionTone;
  children: ReactNode;
  className?: string;
};

export const ToneBadge = ({ tone, children, className }: ToneBadgeProps) => (
  <span
    className={cn(
      'inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
      TONE_CLASS[tone],
      className,
    )}
  >
    {children}
  </span>
);
