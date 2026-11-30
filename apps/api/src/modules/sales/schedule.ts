const MONTHS: Record<string, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannually: 6,
  annually: 12,
};

const DAYS: Record<string, number> = {
  daily: 1,
  weekly: 7,
  biweekly: 14,
};

/**
 * How many calendar months one run of `interval` bills for. A plan that runs
 * more often than monthly bills within the month it runs in.
 */
export const monthsIn = (interval: string): number => MONTHS[interval] ?? 1;

/** The last day of the month `date` is in, on the UTC calendar. */
const lastDayOf = (date: Date): number =>
  new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();

/**
 * The next billing date, counted from the one that was due rather than from
 * today.
 *
 * This is what the legacy form's warning is about: a subscription reactivated
 * without its next run date being moved forward bills every period it slept
 * through. Counting from the scheduled date is what makes that true, and it is
 * also what stops an early manual run from shifting the whole cycle.
 *
 * Months are calendar months, landing on the plan's own day — `billingDay`,
 * the day of the month it was set to run on. A short month without that day
 * bills on its last one instead of overflowing past it: 31 January plus a
 * month is 28 February, not 3 March, which would never bill February at all.
 * The month after is 31 March again, because the day is the plan's and not
 * whatever the previous date happened to be.
 *
 * All of it is counted in UTC, because that is the calendar a DATE value is
 * in — `new Date('2026-03-15')` is midnight UTC, and the wire reads the day
 * back in UTC. Counted in the server's local time, a month across a clock
 * change would end at 23:00 UTC on the previous day.
 */
export const advance = (
  from: Date,
  interval: string,
  billingDay: number = from.getUTCDate(),
): Date => {
  const next = new Date(from.getTime());
  const months = MONTHS[interval];

  if (months === undefined) {
    next.setUTCDate(next.getUTCDate() + (DAYS[interval] ?? 1));
    return next;
  }

  // The 1st first, so moving the month cannot spill into the one after it.
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  next.setUTCDate(Math.min(billingDay, lastDayOf(next)));

  return next;
};
