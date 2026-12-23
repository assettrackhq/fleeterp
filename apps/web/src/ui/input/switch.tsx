import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

type SwitchProps = Omit<
  ComponentProps<'input'>,
  'checked' | 'defaultChecked' | 'onChange' | 'size' | 'type'
> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

export const Switch = ({
  className,
  checked,
  defaultChecked,
  disabled,
  onCheckedChange,
  ...props
}: SwitchProps) => (
  <label
    className={cn(
      'relative inline-flex shrink-0 items-center rounded-full',
      disabled ? 'cursor-not-allowed' : 'cursor-pointer',
      className,
    )}
  >
    <input
      aria-checked={checked}
      checked={checked}
      className="peer sr-only"
      defaultChecked={defaultChecked}
      disabled={disabled}
      onChange={(event) => onCheckedChange?.(event.currentTarget.checked)}
      role="switch"
      type="checkbox"
      {...props}
    />
    <span
      aria-hidden="true"
      className={cn(
        'flex h-4.5 w-8 shrink-0 items-center rounded-full bg-muted-foreground/35 p-0.5 transition-colors',
        'peer-checked:bg-accent [&>span]:peer-checked:translate-x-3.5 peer-disabled:opacity-50',
        'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring',
      )}
    >
      <span className="size-3.5 rounded-full bg-background shadow-sm transition-transform duration-150" />
    </span>
  </label>
);
