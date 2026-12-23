type MyJobsDateRange = { from: string; to: string };

export const myJobsDateRange = (now: Date): MyJobsDateRange => ({
  from: now.toISOString().slice(0, 10),
  to: new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 90),
  )
    .toISOString()
    .slice(0, 10),
});
