import type { MyJob } from '@fleeterp/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CalendarDaysIcon, MapPinIcon, PhoneIcon } from 'lucide-react';
import { orpc } from '@/lib/orpc';
import { useSession } from '@/modules/permissions/hooks/usePermission';
import { ToneBadge } from '@/ui/data-display/toneBadge';
import { EmptyState } from '@/ui/feedback/emptyState';
import { myJobsDateRange } from './myJobsDateRange';

export function MyJobsPage() {
  const { workspace } = useSession();
  const formattedRange = myJobsDateRange(new Date(), workspace.timeZone);
  const today = formattedRange.from;
  const { data, isPending, error } = useQuery(
    orpc.jobForm.list.queryOptions({
      input: formattedRange,
    }),
  );
  return (
    <main
      className="mx-auto w-full max-w-5xl space-y-5 overflow-x-hidden p-3 pb-8 sm:p-6"
      data-testid="my-jobs-page"
    >
      <header>
        <h1 className="text-title font-serif font-semibold tracking-tight">
          My jobs
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your work for today and the next 90 days.
        </p>
      </header>
      {isPending ? (
        <p className="p-4 text-sm text-muted-foreground" role="status">
          Loading jobs…
        </p>
      ) : null}
      {error ? (
        <EmptyState
          title="Jobs could not be loaded"
          description="Check your connection and try again."
        />
      ) : null}
      <JobGroup
        title="Today"
        jobs={data?.items.filter((job) => job.jobDate === today) ?? []}
      />
      <JobGroup
        title="Upcoming"
        jobs={
          data?.items.filter(
            (job) => job.jobDate !== null && job.jobDate !== today,
          ) ?? []
        }
      />
      <JobGroup
        title="Unscheduled"
        jobs={data?.items.filter((job) => job.jobDate === null) ?? []}
      />
    </main>
  );
}

function JobGroup({ title, jobs }: { title: string; jobs: MyJob[] }) {
  return (
    <section aria-labelledby={`my-jobs-${title}`} className="space-y-3">
      <h2
        id={`my-jobs-${title}`}
        className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
      >
        {title}
      </h2>
      {jobs.length === 0 ? (
        <EmptyState
          title={
            title === 'Today'
              ? 'Nothing scheduled today'
              : title === 'Unscheduled'
                ? 'No unscheduled jobs assigned'
                : 'No upcoming jobs assigned'
          }
        />
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {jobs.map((job) => (
          <JobCard job={job} key={job.id} />
        ))}
      </div>
    </section>
  );
}

function JobCard({ job }: { job: MyJob }) {
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.address ?? '')}`;
  const displayDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(
    job.jobDate === null ? undefined : new Date(`${job.jobDate}T00:00:00.000Z`),
  );
  return (
    <article
      className="min-w-0 rounded-lg border border-border bg-card p-4"
      data-testid="my-job-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex min-h-11 items-center text-sm text-muted-foreground">
          <CalendarDaysIcon
            aria-hidden="true"
            className="mr-2 inline size-5 shrink-0"
          />
          {job.jobDate === null ? 'Not scheduled' : displayDate}
        </p>
        <ToneBadge tone={job.statusTone}>{job.statusLabel}</ToneBadge>
      </div>
      <h3 className="min-w-0 text-lg font-semibold">
        <Link
          className="inline-flex min-h-11 items-center break-words focus-visible:outline-2 focus-visible:outline-primary"
          params={{ objectSlug: 'job-forms', recordId: job.id }}
          to="/$objectSlug/$recordId"
        >
          {job.recordNumber} · {job.vehicle || 'Vehicle to be assigned'}
        </Link>
      </h3>
      <p className="mt-1 text-sm">
        {[job.task, job.makeModel].filter(Boolean).join(' · ') ||
          'Service visit'}
      </p>
      <div className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
        <p className="font-semibold">
          {job.customer || 'Customer to be assigned'}
        </p>
        {job.address ? (
          <a
            className="flex min-h-11 items-center gap-2 text-accent underline-offset-4 hover:underline"
            href={maps}
            rel="noreferrer"
            target="_blank"
          >
            <MapPinIcon className="size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{job.address}</span>
          </a>
        ) : null}
        {job.phone ? (
          <a
            className="flex min-h-11 items-center gap-2 text-accent underline-offset-4 hover:underline"
            href={`tel:${job.phone}`}
          >
            <PhoneIcon className="size-5 shrink-0" aria-hidden="true" />
            <span className="break-words">
              {job.phone}
              {job.contactName ? ` · ${job.contactName}` : ''}
            </span>
          </a>
        ) : (
          <p className="text-muted-foreground">
            {job.contactName || 'No contact listed'}
          </p>
        )}
        {job.legacyTechnician ? (
          <p className="text-xs text-muted-foreground">
            Legacy technician: {job.legacyTechnician}
          </p>
        ) : null}
      </div>
    </article>
  );
}
