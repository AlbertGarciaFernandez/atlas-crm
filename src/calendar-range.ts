// MOD-06 · Calendar ranges on civil dates (YYYY-MM-DD). Weeks start on Monday.
import {addDays} from './dates.ts';

export type CalendarView = 'month' | 'week' | 'day';
const weekday = (day: string) => (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7;
const monthStart = (day: string) => day.slice(0, 7) + '-01';
function addMonths(day: string, months: number) {
  const d = new Date(monthStart(day) + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}
export function calendarRange(view: CalendarView, date: string) {
  if (view === 'day') return {start: date, end: date};
  if (view === 'week') {
    const start = addDays(date, -weekday(date));
    return {start, end: addDays(start, 6)};
  }
  return {start: monthStart(date), end: addDays(addMonths(date, 1), -1)};
}
export function shiftDate(view: CalendarView, date: string, step: 1 | -1) {
  return view === 'month'
    ? addMonths(date, step)
    : addDays(date, view === 'week' ? 7 * step : step);
}
/** The days shown by the grid: the range padded to whole Monday–Sunday weeks. */
export function gridDays(view: CalendarView, date: string) {
  const {start, end} = calendarRange(view, date);
  const days: string[] = [];
  for (
    let d = addDays(start, -weekday(start));
    d <= addDays(end, 6 - weekday(end));
    d = addDays(d, 1)
  )
    days.push(d);
  return days;
}
