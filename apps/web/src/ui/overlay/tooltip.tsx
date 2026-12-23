import { Tooltip as TooltipPrimitive } from 'radix-ui';
import { type ComponentProps, useContext } from 'react';
import { cn } from '@/lib/cn';
import { OverlayLayer } from './layer';

export const TooltipProvider = TooltipPrimitive.Provider;
export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export const TooltipContent = ({
  className,
  sideOffset = 4,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Content>) => {
  const layer = useContext(OverlayLayer);

  return (
    <TooltipPrimitive.Portal container={layer}>
      <TooltipPrimitive.Content
        className={cn(
          'pointer-events-none z-50 whitespace-pre rounded-md border border-border bg-card px-1.5 text-caption font-medium leading-5 text-card-foreground shadow-lg',
          className,
        )}
        sideOffset={sideOffset}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
};
