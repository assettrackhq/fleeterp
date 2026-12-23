import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { type ComponentProps, useContext, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { DialogFocus, OverlayLayer } from './layer';

// Form autofocus can run before a parent's focus scope or ref callback. Keep
// a live outside-dialog fallback for controlled dialogs without a trigger.
let lastFocusedOutside: HTMLElement | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (event) => {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest('[role="dialog"]') === null
    ) {
      lastFocusedOutside = event.target;
    }
  });
}

export const Dialog = (props: ComponentProps<typeof DialogPrimitive.Root>) => {
  const previousFocus = useRef<HTMLElement | null>(null);
  const open = props.open ?? props.defaultOpen;
  if (
    open &&
    previousFocus.current === null &&
    typeof document !== 'undefined'
  ) {
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }
  return (
    <DialogFocus.Provider value={previousFocus}>
      <DialogPrimitive.Root {...props} />
    </DialogFocus.Provider>
  );
};
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/**
 * `hasClose` turns off the floating corner button for a dialog whose own header
 * owns that corner — the command menu puts its close inside the search row, so
 * the two would otherwise sit on top of each other.
 */
export const DialogContent = ({
  className,
  children,
  hasClose = true,
  onCloseAutoFocus,
  ref,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  hasClose?: boolean;
}) => {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const previousFocus = useContext(DialogFocus);

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/20 backdrop-blur-[1px]" />
      <DialogPrimitive.Content
        ref={(element) => {
          setNode(element);
          if (typeof ref === 'function') ref(element);
          else if (ref) ref.current = element;
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          const opener =
            lastFocusedOutside?.isConnected === true &&
            lastFocusedOutside.closest('[role="dialog"]') === null
              ? lastFocusedOutside
              : previousFocus.current;
          previousFocus.current = null;
          if (event.defaultPrevented || opener?.isConnected !== true) return;
          event.preventDefault();
          opener.focus();
        }}
        className={cn(
          // Never wider than the screen and never taller than it: a create form
          // with twenty fields has to end somewhere on a phone.
          'fixed left-1/2 top-1/2 z-50 grid w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4',
          'max-h-[calc(100dvh-2rem)] overflow-y-auto',
          'rounded-xl border border-border bg-card p-4 text-card-foreground shadow-lg sm:p-6',
          className,
        )}
        {...props}
      >
        <OverlayLayer.Provider value={node}>
          {children}
          {hasClose && (
            <DialogPrimitive.Close
              className="absolute right-3 top-3 flex size-control shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:size-11"
              type="button"
            >
              <XIcon className="size-4" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          )}
        </OverlayLayer.Provider>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
};

export const DialogHeader = ({
  className,
  ...props
}: ComponentProps<'div'>) => (
  <div className={cn('flex flex-col gap-1.5 pr-8', className)} {...props} />
);

export const DialogFooter = ({
  className,
  ...props
}: ComponentProps<'div'>) => (
  <div
    className={cn(
      'flex flex-col-reverse items-center gap-2 sm:flex-row sm:justify-end',
      className,
    )}
    {...props}
  />
);

export const DialogTitle = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>) => (
  <DialogPrimitive.Title
    className={cn('text-field font-semibold leading-5', className)}
    {...props}
  />
);

export const DialogDescription = ({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) => (
  <DialogPrimitive.Description
    className={cn('text-label text-muted-foreground', className)}
    {...props}
  />
);
