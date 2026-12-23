import { Popover as PopoverPrimitive } from 'radix-ui';
import { type ComponentProps, useContext } from 'react';
import { cn } from '@/lib/cn';
import { OverlayLayer } from './layer';
import { OVERLAY_STYLES } from './overlayStyles';

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;

export const PopoverContent = ({
  className,
  align = 'start',
  sideOffset = 4,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) => {
  const layer = useContext(OverlayLayer);

  return (
    <PopoverPrimitive.Portal container={layer}>
      <PopoverPrimitive.Content
        align={align}
        className={cn(OVERLAY_STYLES.popup, 'w-72 p-3 outline-none', className)}
        collisionPadding={8}
        sideOffset={sideOffset}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
};
