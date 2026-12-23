import { Label as LabelPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

type LabelProps = ComponentProps<typeof LabelPrimitive.Root>;

export const Label = ({ className, htmlFor, ...props }: LabelProps) => {
  const style = cn(
    'text-label font-medium leading-4 text-muted-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
    className,
  );

  // A caption with no target is not a label: a bare <label> would promise an
  // accessible association that does not exist. Labels around or for controls
  // remain real labels so click-to-focus and click-to-toggle keep working.
  if (htmlFor === undefined) {
    const { children, ...captionProps } = props;
    return (
      <LabelPrimitive.Root asChild className={style} {...captionProps}>
        <span>{children}</span>
      </LabelPrimitive.Root>
    );
  }

  return <LabelPrimitive.Root className={style} htmlFor={htmlFor} {...props} />;
};
