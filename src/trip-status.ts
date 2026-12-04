// TASS-03 · Trip file list with a derived status. The status is never stored or set by hand: it is worked out
// from the trip's local dates, its bookings and its services, and every row says why it has that status.
import type {Travel, Trip} from './travel.ts';
import {deriveAlerts} from './alerts.ts';
import type {Service} from './services.ts';
import type {Task} from './followup.ts';

export const tripStatuses = ['quoting', 'upcoming', 'traveling', 'completed', 'cancelled'] as const;
export type TripStatus = (typeof tripStatuses)[number];
export const tripStatusLabel: Record<TripStatus, string> = {
  quoting: 'Quoting',
  upcoming: 'Upcoming',
  traveling: 'Traveling',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
type ServiceLike = {tripId: string; status: string};
export type TripFile = {
  trip: Trip;
  customerName: string;
  status: TripStatus;
  reason: string;
  bookings: number;
  outstandingCents: number;
};

/** today is the agency's local calendar date (YYYY-MM-DD), see localDate(). */
export function tripStatus(
  trip: Trip,
  travel: Travel,
  services: ServiceLike[],
  today: string,
): {status: TripStatus; reason: string} {
  const own = services.filter((s) => s.tripId === trip.id);
  const bookings = travel.bookings.filter((b) => b.tripId === trip.id);
  if (own.length && own.every((s) => s.status === 'cancelled'))
    return {status: 'cancelled', reason: `All ${own.length} service(s) are cancelled.`};
  if (!bookings.length)
    return {
      status: 'quoting',
      reason: own.length
        ? 'Services planned, but no booking recorded yet.'
        : 'No booking recorded yet.',
    };
  const n = `${bookings.length} booking(s)`;
  if (today < trip.start) return {status: 'upcoming', reason: `${n}; departs ${trip.start}.`};
  if (today <= trip.end)
    return {status: 'traveling', reason: `${n}; travel dates ${trip.start} to ${trip.end}.`};
  return {status: 'completed', reason: `${n}; returned ${trip.end}.`};
}

export type TripFileFilter = {status: TripStatus | 'all'; customerId: string; query: string};

export function tripFiles(
  travel: Travel,
  services: ServiceLike[],
  today: string,
  filter: TripFileFilter = {status: 'all', customerId: '', query: ''},
): TripFile[] {
  const q = filter.query.trim().toLowerCase();
  return travel.trips
    .map((trip) => {
      const bookings = travel.bookings.filter((b) => b.tripId === trip.id);
      return {
        trip,
        customerName: travel.customers.find((c) => c.id === trip.customerId)?.name ?? 'Unknown',
        ...tripStatus(trip, travel, services, today),
        bookings: bookings.length,
        outstandingCents: bookings.reduce((n, b) => n + Math.max(0, b.total - b.paid), 0),
      };
    })
    .filter(
      (f) =>
        (filter.status === 'all' || f.status === filter.status) &&
        (!filter.customerId || f.trip.customerId === filter.customerId) &&
        (f.trip.destination + ' ' + f.customerName).toLowerCase().includes(q),
    )
    .sort((a, b) => a.trip.start.localeCompare(b.trip.start) || a.trip.id.localeCompare(b.trip.id));
}

/**
 * MOD-03 · What the travel file header shows: the same derived status as the trip list, the booking
 * balance, and the most urgent open alert of this trip (high first, then earliest due), with a count.
 * Alerts come from the shared alert derivation, so the header never disagrees with Alerts & deadlines.
 */
export function tripHeader(
  trip: Trip,
  travel: Travel,
  services: Service[],
  tasks: Task[],
  today: string,
) {
  const bookings = travel.bookings.filter((b) => b.tripId === trip.id);
  const alerts = deriveAlerts(travel, services, tasks, today)
    .filter((a) => a.tripId === trip.id)
    .sort(
      (a, b) =>
        Number(b.severity === 'high') - Number(a.severity === 'high') ||
        a.due.localeCompare(b.due) ||
        a.id.localeCompare(b.id),
    );
  return {
    ...tripStatus(trip, travel, services, today),
    totalCents: bookings.reduce((n, b) => n + b.total, 0),
    paidCents: bookings.reduce((n, b) => n + b.paid, 0),
    outstandingCents: bookings.reduce((n, b) => n + Math.max(0, b.total - b.paid), 0),
    nextAlert: alerts[0] ?? null,
    alertCount: alerts.length,
  };
}
