// Routly's field treatment, expressed with FleetERP's existing colour and size
// tokens. A text tint works on both the canvas and a card in every theme.
export const CONTROL_STYLES = {
  fill: 'bg-foreground/[0.05] hover:bg-foreground/[0.08]',
  fillDisabled:
    'disabled:bg-foreground/[0.05] disabled:hover:bg-foreground/[0.05]',
  base: 'h-control pointer-coarse:h-11 w-full rounded-md px-2.5 outline-none transition-[color,background-color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:text-muted-foreground',
} as const;
