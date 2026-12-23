import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { CONTROL_STYLES } from './controlStyles';

const disabledFill = `${CONTROL_STYLES.fillDisabled} disabled:text-muted-foreground`;

export const buttonVariants = cva(
  'inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: `bg-primary text-primary-foreground hover:opacity-90 ${disabledFill}`,
        destructive: `bg-destructive text-destructive-foreground hover:opacity-90 ${disabledFill}`,
        outline: `${CONTROL_STYLES.fill} ${CONTROL_STYLES.fillDisabled} text-foreground`,
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:bg-secondary/50',
        ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
        link: 'text-accent underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-control px-3 text-body pointer-coarse:h-11',
        sm: 'h-8 px-2.5 text-label pointer-coarse:h-11',
        lg: 'h-12 px-6 text-body',
        icon: 'size-control justify-center pointer-coarse:size-11',
        'icon-sm': 'size-8 justify-center pointer-coarse:size-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    icon?: ReactNode;
  };

export const Button = ({
  className,
  variant,
  size,
  asChild = false,
  icon,
  children,
  ...props
}: ButtonProps) => {
  const Component = asChild ? Slot.Root : 'button';

  return (
    <Component
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </Component>
  );
};
