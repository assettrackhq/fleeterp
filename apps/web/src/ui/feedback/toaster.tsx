import type { ComponentProps } from 'react';
import { Toaster as Sonner } from 'sonner';

/**
 * Toasts carry the theme tokens explicitly: sonner renders into a portal that
 * sits outside the app's own `.dark` class in some layouts.
 */
export const Toaster = (props: ComponentProps<typeof Sonner>) => (
  <Sonner
    position="bottom-right"
    toastOptions={{
      classNames: {
        toast:
          'group border border-border bg-popover text-popover-foreground rounded-md shadow-md',
        description: 'text-muted-foreground',
        actionButton: 'bg-primary text-primary-foreground',
        cancelButton: 'bg-muted text-muted-foreground',
        error: 'text-tone-danger',
        success: 'text-tone-active',
      },
    }}
    {...props}
  />
);
