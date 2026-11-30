import type { ObjectBreakdown } from '@fleeterp/contracts';
import { Link } from '@tanstack/react-router';
import { inSentence } from '@/modules/object-metadata/utils/inSentence';
import { headlineTotal } from '../utils/headlineTotal';

/**
 * The four numbers the legacy list screens already carry above their tables —
 * "Total Active Customers : 654", "Total Open Job Form : 110 (Prepared +
 * Signed + Programmed)". The office reads the business in those terms, so the
 * dashboard opens with them rather than with a number nobody asked for.
 *
 * Each tile is the filter that produced it, so the answer to "which ones?" is
 * one click rather than a second screen.
 */
const HEADLINES = [
  { objectName: 'customers', label: 'Active customers', statuses: ['active'] },
  { objectName: 'assets', label: 'Assets installed', statuses: ['active'] },
  {
    objectName: 'job-forms',
    label: 'Open job forms',
    statuses: ['prepared', 'signed', 'programmed'],
  },
  { objectName: 'sim-cards', label: 'SIM cards in stock', statuses: ['blank'] },
];

export const HeadlineStats = ({
  breakdowns,
}: {
  breakdowns: ObjectBreakdown[];
}) => (
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {HEADLINES.map((headline) => {
      const breakdown = breakdowns.find(
        (candidate) => candidate.objectName === headline.objectName,
      );

      if (breakdown === undefined) return null;

      const total = headlineTotal(breakdown, headline.statuses);

      return (
        <Link
          className="rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:border-primary/40"
          key={headline.label}
          params={{ objectSlug: headline.objectName }}
          search={{
            filters: [
              {
                id: `dashboard-${headline.objectName}`,
                fieldName: 'status',
                operator: 'isAnyOf' as const,
                value: headline.statuses,
              },
            ],
          }}
          to="/$objectSlug"
        >
          <p className="text-xs text-muted-foreground">{headline.label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{total}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            of {breakdown.total} {inSentence(breakdown.label)}
          </p>
        </Link>
      );
    })}
  </div>
);
