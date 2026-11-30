/**
 * Every Display renders this when its value is absent, so an empty cell reads
 * the same everywhere and is distinguishable from a value that failed to load.
 */
export const EmptyFieldDisplay = () => (
  <span className="text-muted-foreground/50">—</span>
);
