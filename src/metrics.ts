// BI-01: every number on the BI screen says what it counts, what it leaves out and which records
// make it up. Proposal totals are not bookings, customer collections are not agency commission,
// and alternatives of one offer are counted once.
import type {Proposal} from './documents.ts';
import {commissionRows, type CommissionRecord, type EstimateLink} from './commission-ledger.ts';
import {currentProposalValue, isArchived, type Lead} from './sales.ts';
import type {Travel} from './travel.ts';

export type MetricRecord = {label: string; amount?: number; note?: string; tripId?: string | null};
export type ExplainedMetric = {
  key: string;
  label: string;
  kind: 'money' | 'count';
  value: number;
  definition: string;
  records: MetricRecord[];
  unknown?: {count: number; policy: string};
};

export function explainMetrics(
  travel: Travel,
  leads: Lead[],
  proposals: Proposal[],
  links: EstimateLink[],
  ledger: CommissionRecord[],
): ExplainedMetric[] {
  const trip = (id: string) => travel.trips.find((t) => t.id === id)?.destination ?? 'Unknown trip';
  const active = leads.filter((l) => !isArchived(l)),
    archived = leads.filter(isArchived);
  const open = active.filter((l) => !['won', 'lost'].includes(l.stage));
  const current = proposals.filter((p) => !p.supersededBy);
  // One entry per offer: the booked option, else the highest alternative; standalone quotes as they are.
  const groups = new Map<string, Proposal>();
  const standalone: Proposal[] = [];
  for (const p of current) {
    if (!p.offerGroupId) {
      standalone.push(p);
      continue;
    }
    const booked = current.find(
      (q) =>
        q.offerGroupId === p.offerGroupId && travel.bookings.some((b) => b.proposalId === q.id),
    );
    const prev = groups.get(p.offerGroupId);
    groups.set(p.offerGroupId, booked ?? (!prev || p.amountCents > prev.amountCents ? p : prev));
  }
  const counted = [...standalone, ...groups.values()];
  const linked = new Set(leads.map((l) => l.proposalId).filter(Boolean));
  const commissions = commissionRows(travel, links, ledger);
  const confirmed = commissions.filter((r) => r.confirmed !== null),
    unconfirmed = commissions.filter((r) => r.confirmed === null);
  const bookingValue = travel.bookings.reduce((n, b) => n + b.total, 0),
    paid = travel.bookings.reduce((n, b) => n + b.paid, 0);
  return [
    {
      key: 'booking-value',
      label: 'Booking value',
      kind: 'money',
      value: bookingValue,
      definition: 'Sum of recorded booking totals. Quotes and inquiry budgets are not included.',
      records: travel.bookings.map((b) => ({
        label: b.title,
        amount: b.total,
        tripId: b.tripId,
        note: trip(b.tripId),
      })),
    },
    {
      key: 'collected',
      label: 'Collected from customers',
      kind: 'money',
      value: paid,
      definition:
        'Net customer payments recorded on bookings (payments minus refunds). This is not agency commission.',
      records: travel.bookings
        .filter((b) => b.paid > 0)
        .map((b) => ({
          label: b.title,
          amount: b.paid,
          tripId: b.tripId,
          note:
            (b.payments?.length ?? 0) +
            ' receipt(s)' +
            (b.refunds?.length ? ' · ' + b.refunds.length + ' refund(s)' : ''),
        })),
    },
    {
      key: 'open-budget',
      label: 'Open opportunity budget',
      kind: 'money',
      value: open.reduce((n, l) => n + l.budgetCents, 0),
      definition: `Budgets of ${open.length} open inquiries (not won, lost or archived). A budget is not a sale.`,
      records: open.map((l) => ({
        label: l.destination,
        amount: l.budgetCents,
        tripId: l.tripId,
        note: l.stage,
      })),
    },
    {
      key: 'proposal-value',
      label: 'Current proposal value',
      kind: 'money',
      value: currentProposalValue(proposals, travel),
      definition: `${counted.length} current quote(s): superseded revisions excluded; each offer counted once (booked option, else the highest alternative). Proposed is not booked.`,
      records: counted.map((p) => ({
        label: p.title + (p.optionLabel ? ' · option ' + p.optionLabel : ''),
        amount: p.amountCents,
        tripId: p.tripId,
        note: p.status + (linked.has(p.id) ? '' : ' · no inquiry linked'),
      })),
    },
    {
      key: 'confirmed-commission',
      label: 'Confirmed agency commission',
      kind: 'money',
      value: confirmed.reduce((n, r) => n + (r.confirmed ?? 0), 0),
      definition: `Supplier-confirmed net commission on ${confirmed.length} of ${commissions.length} quote-based booking(s), after adjustments.`,
      records: confirmed.map((r) => ({
        label: r.title,
        amount: r.confirmed!,
        tripId: r.tripId,
        note: r.status,
      })),
      unknown: {
        count: unconfirmed.length,
        policy:
          'Bookings without a confirmed commission are counted here and left out of the total, never estimated as zero.',
      },
    },
    {
      key: 'won',
      label: 'Won inquiries',
      kind: 'count',
      value: active.filter((l) => l.stage === 'won').length,
      definition: `Active inquiries won by an accepted booking. ${archived.length} archived inquiry(ies) are history and not counted.`,
      records: active
        .filter((l) => l.stage === 'won')
        .map((l) => ({label: l.destination, tripId: l.tripId})),
    },
  ];
}
