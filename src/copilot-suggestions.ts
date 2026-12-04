// MOD-08 · What is worth doing next, each with the record behind it. Read-only: opening one writes nothing.
import {deriveAlerts} from './alerts.ts';
import type {ClientPacket} from './client-experience.ts';
import type {Proposal} from './documents.ts';
import type {Task} from './followup.ts';
import {isArchived, type Lead} from './sales.ts';
import type {Service} from './services.ts';
import type {Travel} from './travel.ts';

export type Suggestion = {
  id: string;
  tripId: string;
  destination: string;
  action: string;
  evidence: string;
  panel: 'reservations' | 'quotes' | 'activity' | 'publication';
};
export function suggestActions(
  src: {
    travel: Travel;
    leads?: Lead[];
    proposals?: Proposal[];
    services?: Service[];
    tasks?: Task[];
    clientPackets?: ClientPacket[];
  },
  today: string,
): Suggestion[] {
  const {travel} = src,
    out: Suggestion[] = [];
  const add = (tripId: string, s: Omit<Suggestion, 'tripId' | 'destination'>) => {
    const trip = travel.trips.find((t) => t.id === tripId);
    if (trip && trip.end >= today) out.push({...s, tripId, destination: trip.destination});
  };
  for (const a of deriveAlerts(travel, src.services ?? [], src.tasks ?? [], today))
    if (a.tripId)
      add(a.tripId, {
        id: a.id,
        action:
          a.kind === 'payment'
            ? 'Follow up a payment'
            : a.kind === 'service'
              ? 'Confirm a service'
              : 'Complete a task',
        evidence: `${a.title} · due ${a.due}`,
        panel: a.kind === 'task' ? 'activity' : 'reservations',
      });
  const quotes = (src.proposals ?? []).filter((p) => !p.supersededBy);
  for (const lead of src.leads ?? [])
    if (
      lead.tripId &&
      lead.stage === 'qualified' &&
      !isArchived(lead) &&
      !quotes.some((p) => p.tripId === lead.tripId)
    )
      add(lead.tripId, {
        id: 'quote:' + lead.id,
        action: 'Prepare a quote',
        evidence: `Qualified inquiry for ${lead.destination} has no quote.`,
        panel: 'quotes',
      });
  for (const trip of travel.trips) {
    const own = quotes.filter((p) => p.tripId === trip.id),
      booked = travel.bookings.some((b) => b.tripId === trip.id);
    const draft = own.find((p) => p.status === 'draft');
    if (draft && !booked)
      add(trip.id, {
        id: 'review:' + draft.id,
        action: 'Review a draft quote',
        evidence: `${draft.title} is not approved yet.`,
        panel: 'quotes',
      });
    if (booked && !(src.clientPackets ?? []).some((p) => p.tripId === trip.id && !p.revoked))
      add(trip.id, {
        id: 'pack:' + trip.id,
        action: 'Prepare the travel pack',
        evidence: 'Booked, with no published travel pack.',
        panel: 'publication',
      });
  }
  // One of each kind of action first, so a long task list never hides the rest.
  const seen = new Map<string, number>();
  return out
    .map((s) => {
      const rank = seen.get(s.action) ?? 0;
      seen.set(s.action, rank + 1);
      return {s, rank};
    })
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.s);
}
