import { Skeleton } from '@/ui/data-display/skeleton';

const FIELD_PLACEHOLDERS = [
  'first',
  'second',
  'third',
  'fourth',
  'fifth',
  'sixth',
];

/** Keep a suspended settings panel's card and two-column fields in place. */
export const SettingsSectionSkeleton = ({
  fieldCount = 6,
}: {
  fieldCount?: number;
}) => (
  <section
    aria-busy="true"
    aria-label="Loading settings section"
    className="rounded-lg border border-border bg-card"
  >
    <div className="space-y-2 border-b border-border p-4 sm:px-5">
      <Skeleton className="h-4 w-36" />
      <Skeleton className="h-3 w-full max-w-md" />
    </div>
    <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
      {FIELD_PLACEHOLDERS.slice(0, fieldCount).map((placeholder) => (
        <div className="space-y-2" key={placeholder}>
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-control w-full" />
        </div>
      ))}
    </div>
  </section>
);
