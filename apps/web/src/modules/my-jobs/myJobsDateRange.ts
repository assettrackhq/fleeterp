type MyJobsDateRange = { from: string; to: string };

export const myJobsDateRange = (
  now: Date,
  timeZone: string,
): MyJobsDateRange => {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const [year, month, day] = today.split('-').map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    throw new RangeError('The workspace calendar day is invalid');
  }
  return {
    from: today,
    to: new Date(Date.UTC(year, month - 1, day + 90))
      .toISOString()
      .slice(0, 10),
  };
};
