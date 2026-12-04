// Calendar dates (YYYY-MM-DD) are local to the agency; timestamps (ISO with time) are instants.
// UI "today" must be the local calendar day, never the UTC slice of an ISO timestamp.

/** Local calendar date of an instant, e.g. 2027-04-01 for 00:30 in Madrid (UTC 22:30 the day before). */
export function localDate(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
/** Calendar arithmetic on a YYYY-MM-DD date, independent of time zone. */
export function addDays(day: string, days: number): string {
  const d = new Date(day + 'T00:00:00Z');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(d.getTime()) ||
    d.toISOString().slice(0, 10) !== day
  )
    throw Error('Invalid date.');
  return new Date(d.getTime() + days * 86400000).toISOString().slice(0, 10);
}
