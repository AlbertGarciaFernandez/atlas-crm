import type {Lead} from './sales.ts';
import {isArchived} from './sales.ts';
import type {Travel} from './travel.ts';
import type {Task} from './followup.ts';
import {paymentCalendar} from './reservations.ts';
import type {Service} from './services.ts';
export type QueueFilter = {query: string; stage: string; product: string; source: string};
export function inquiryQueue(leads: Lead[], travel: Travel, filter: QueueFilter) {
  const q = filter.query.trim().toLowerCase();
  return leads
    .filter(
      (l) =>
        !isArchived(l) &&
        (filter.stage === 'all' || l.stage === filter.stage) &&
        (filter.product === 'all' || l.brief?.products?.includes(filter.product)) &&
        (filter.source === 'all' || (l.source ?? 'Unknown') === filter.source) &&
        [
          l.destination,
          travel.customers.find((c) => c.id === l.customerId)?.name,
          l.brief?.preferences,
          l.source,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q),
    )
    .sort(
      (a, b) => (b.receivedAt ?? '').localeCompare(a.receivedAt ?? '') || a.id.localeCompare(b.id),
    );
}
export type CalendarEntry = {
  id: string;
  date: string;
  kind: 'departure' | 'return' | 'payment' | 'service' | 'task';
  title: string;
  tripId: string | null;
  status: string;
};
export function agencyCalendar(
  travel: Travel,
  services: Service[],
  tasks: Task[],
  today: string,
): CalendarEntry[] {
  return [
    ...travel.trips.flatMap((t) => [
      {
        id: 'departure:' + t.id,
        date: t.start,
        kind: 'departure' as const,
        title: t.destination,
        tripId: t.id,
        status: 'planned',
      },
      {
        id: 'return:' + t.id,
        date: t.end,
        kind: 'return' as const,
        title: t.destination,
        tripId: t.id,
        status: 'planned',
      },
    ]),
    ...paymentCalendar(travel, today).map((r) => ({
      id: 'pay:' + r.bookingId + ':' + r.label,
      date: r.due,
      kind: 'payment' as const,
      title: r.title + ' · ' + r.label,
      tripId: r.tripId,
      status: r.status,
    })),
    ...services
      .filter((s) => s.status !== 'cancelled')
      .map((s) => ({
        id: 'service:' + s.id,
        date: s.deadline,
        kind: 'service' as const,
        title: s.title,
        tripId: s.tripId,
        status: s.status,
      })),
    ...tasks.map((t) => ({
      id: 'task:' + t.id,
      date: t.due,
      kind: 'task' as const,
      title: t.title,
      tripId: t.tripId,
      status: t.done ? 'completed' : 'open',
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
