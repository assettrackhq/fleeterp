import { CheckIcon } from 'lucide-react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { type ComponentProps, useContext } from 'react';
import { cn } from '@/lib/cn';
import { OverlayLayer } from './layer';
import { OVERLAY_STYLES } from './overlayStyles';

export const DropdownMenu = MenuPrimitive.Root;
export const DropdownMenuTrigger = MenuPrimitive.Trigger;
export const DropdownMenuGroup = MenuPrimitive.Group;
export const DropdownMenuSub = MenuPrimitive.Sub;

export const DropdownMenuContent = ({
  className,
  sideOffset = 4,
  ...props
}: ComponentProps<typeof MenuPrimitive.Content>) => {
  const layer = useContext(OverlayLayer);

  return (
    <MenuPrimitive.Portal container={layer}>
      <MenuPrimitive.Content
        collisionPadding={8}
        className={cn(
          OVERLAY_STYLES.popup,
          'max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-40 overflow-y-auto p-1',
          className,
        )}
        sideOffset={sideOffset}
        {...props}
      />
    </MenuPrimitive.Portal>
  );
};

const itemClass =
  'relative flex min-h-row w-full cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-body outline-none transition-colors focus:bg-muted focus:text-foreground data-[disabled]:pointer-events-none data-[disabled]:text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0';

export const DropdownMenuItem = ({
  className,
  variant = 'default',
  ...props
}: ComponentProps<typeof MenuPrimitive.Item> & {
  variant?: 'default' | 'destructive';
}) => (
  <MenuPrimitive.Item
    className={cn(
      itemClass,
      variant === 'destructive'
        ? 'text-destructive focus:text-destructive'
        : '[&_svg]:text-muted-foreground',
      className,
    )}
    {...props}
  />
);

export const DropdownMenuCheckboxItem = ({
  className,
  children,
  ...props
}: ComponentProps<typeof MenuPrimitive.CheckboxItem>) => (
  <MenuPrimitive.CheckboxItem
    className={cn(itemClass, 'pr-8', className)}
    {...props}
  >
    {children}
    <span className="absolute right-2.5 flex size-3.5 items-center justify-center">
      <MenuPrimitive.ItemIndicator>
        <CheckIcon className="size-3.5 text-accent" />
      </MenuPrimitive.ItemIndicator>
    </span>
  </MenuPrimitive.CheckboxItem>
);

export const DropdownMenuLabel = ({
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.Label>) => (
  <MenuPrimitive.Label
    className={cn(
      'px-2.5 pb-1 pt-2 text-label text-muted-foreground',
      className,
    )}
    {...props}
  />
);

export const DropdownMenuSeparator = ({
  className,
  ...props
}: ComponentProps<typeof MenuPrimitive.Separator>) => (
  <MenuPrimitive.Separator
    className={cn('-mx-1 my-1 h-px bg-border', className)}
    {...props}
  />
);
