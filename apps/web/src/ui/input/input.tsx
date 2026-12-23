import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/**
 * 16px below the `md` breakpoint, 14px above it. Not a type decision: iOS
 * zooms the page in on a focused field whose text is smaller than 16px, and it
 * does not zoom back out — every tap into a form would leave the layout
 * scrolled sideways. The textarea and the command input say the same thing.
 */
export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input
    className={cn(
      'flex min-h-control w-full rounded-md border border-input bg-background px-3 py-2 text-base font-medium transition-colors md:text-field',
      'placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
      'file:border-0 file:bg-transparent file:text-sm file:font-medium',
      className,
    )}
    {...props}
  />
);
