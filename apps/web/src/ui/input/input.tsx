import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { CONTROL_STYLES } from './controlStyles';

/**
 * 16px below the `md` breakpoint, 14px above it. Not a type decision: iOS
 * zooms the page in on a focused field whose text is smaller than 16px, and it
 * does not zoom back out — every tap into a form would leave the layout
 * scrolled sideways. The textarea and the command input say the same thing.
 */
export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input
    className={cn(
      CONTROL_STYLES.base,
      CONTROL_STYLES.fill,
      CONTROL_STYLES.fillDisabled,
      'text-base font-medium md:text-field',
      'file:border-0 file:bg-transparent file:text-sm file:font-medium',
      className,
    )}
    data-autofocus={props.autoFocus ? '' : undefined}
    {...props}
  />
);
