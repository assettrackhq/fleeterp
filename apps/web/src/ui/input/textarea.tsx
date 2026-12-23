import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { CONTROL_STYLES } from './controlStyles';

export const Textarea = ({
  className,
  ...props
}: ComponentProps<'textarea'>) => (
  <textarea
    className={cn(
      CONTROL_STYLES.base,
      CONTROL_STYLES.fill,
      CONTROL_STYLES.fillDisabled,
      'h-auto min-h-20 py-2 text-base leading-5 md:text-field',
      className,
    )}
    {...props}
  />
);
