import { Collapsible as CollapsiblePrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export const Collapsible = CollapsiblePrimitive.Root;
export const CollapsibleTrigger = CollapsiblePrimitive.Trigger;

/**
 * The height animation is here rather than at each call site because it depends
 * on `--radix-collapsible-content-height`, which only this component's own
 * element carries. `overflow-hidden` is what makes the animation a reveal
 * instead of a squash.
 */
export const CollapsibleContent = ({
  className,
  ...props
}: ComponentProps<typeof CollapsiblePrimitive.Content>) => (
  <CollapsiblePrimitive.Content
    className={cn(
      'overflow-hidden',
      'data-[state=open]:animate-collapsible-down data-[state=closed]:animate-collapsible-up',
      'motion-reduce:animate-none',
      className,
    )}
    {...props}
  />
);
