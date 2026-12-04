import type {Travel} from './travel.ts';
import type {Workspace} from './demo-model.ts';
import {tripSourcingDefaults, type Lead} from './sales.ts';
import type {Proposal} from './documents.ts';
import type {Task} from './followup.ts';
import type {Service} from './services.ts';
import type {GuideEntry} from './client-experience.ts';
import type {TripDocument} from './trip-documents.ts';
import {findCandidates} from './supplier-agreements.ts';
import {suggestRate} from './rate-rules.ts';
import {deriveAlerts} from './alerts.ts';
import {draftMessage} from './followup.ts';
export type TripContext = {
  travel: Travel;
  workspace: Workspace;
  leads: Lead[];
  proposals: Proposal[];
  tasks: Task[];
  services: Service[];
  guide: GuideEntry[];
  documents: TripDocument[];
};
export type TripAction =
  | 'review'
  | 'suppliers'
  | 'quote-check'
  | 'guide-check'
  | 'message'
  | 'explain';
/** Evidence behind an answer: the record, why it matters and the travel-file panel where it can be opened and acted on. */
export type TripSource = {
  kind: 'alert' | 'proposal' | 'lead' | 'booking' | 'guide' | 'packet';
  id: string;
  label: string;
  why: string;
  panel: 'reservations' | 'quotes' | 'activity' | 'guide' | 'publication' | 'overview';
};
export type TripAnswer = {
  title: string;
  description: string;
  columns: string[];
  rows: string[][];
  source: string;
  sources?: TripSource[];
};
export function tripCopilot(
  ctx: TripContext,
  tripId: string,
  action: TripAction,
  input: {today: string; category?: string; query?: string; brand?: string; product?: string},
): TripAnswer {
  const t = ctx.travel.trips.find((t) => t.id === tripId);
  if (!t) throw Error('Travel file not found.');
  const customer = ctx.travel.customers.find((c) => c.id === t.customerId);
  if (!customer) throw Error('Customer not found.');
  const q = ctx.proposals.filter((p) => p.tripId === tripId && !p.supersededBy),
    b = ctx.travel.bookings.filter((b) => b.tripId === tripId),
    lead = ctx.leads.find((l) => l.tripId === tripId);
  const eur = (n: number) => 'EUR ' + (n / 100).toFixed(2);
  switch (action) {
    case 'review': {
      const alerts = deriveAlerts(ctx.travel, ctx.services, ctx.tasks, input.today, 30).filter(
        (a) => a.tripId === tripId,
      );
      return {
        title: 'Travel file review',
        description:
          t.destination +
          ' · ' +
          t.start +
          ' – ' +
          t.end +
          ' · ' +
          eur(b.reduce((n, r) => n + r.total - r.paid, 0)) +
          ' recorded outstanding balance.',
        columns: ['Attention item', 'Due', 'Priority'],
        rows: alerts.map((a) => [a.title, a.due, a.severity]),
        source: 'Linked bookings, services and tasks; 30-day window',
      };
    }
    case 'suppliers': {
      const candidates = findCandidates(
        ctx.workspace.suppliers,
        input.category ?? '',
        input.query ?? '',
      );
      if (!input.category && !input.query?.trim())
        throw Error('Choose a product category or search term.');
      const rows = candidates.slice(0, 30).map((s) => {
        const r = suggestRate(s, {
          market: 'ES',
          brand: input.brand ?? '',
          product: input.product ?? '',
          bookingDate: input.today,
          travelDate: t.start,
        });
        return [
          s.name,
          s.category,
          s.registration,
          r.rate
            ? r.rate.gross + '% gross / ' + r.rate.scope!.share + '% retained'
            : r.status === 'ambiguous'
              ? 'Conflicting rules'
              : 'No applicable verified rule',
        ];
      });
      return {
        title: 'Candidate suppliers',
        description:
          candidates.length +
          ' local catalog matches. Check actual availability, quote and customer suitability; no reservation or automatic ranking.',
        columns: ['Supplier', 'Category', 'Registration', 'Structured rate'],
        rows,
        source: 'Local catalog and explicitly confirmed scoped rules',
      };
    }
    case 'quote-check': {
      const budget = lead ? tripSourcingDefaults(lead).budgetCents : null;
      const rows = q.map((p) => [
        p.title,
        eur(p.amountCents),
        p.status,
        budget === null
          ? 'Budget not recorded'
          : p.amountCents <= budget
            ? 'Within trip budget'
            : 'Over trip budget',
        p.validUntil ?? 'No validity recorded',
      ]);
      return {
        title: 'Proposal review',
        description:
          'Current alternatives only. Prices are recorded locally, not live quotes. Missing alternatives must be prepared from actual supplier offers.',
        columns: ['Proposal', 'Total', 'Status', 'Budget', 'Validity'],
        rows,
        source: 'Current proposals and linked inquiry',
      };
    }
    case 'guide-check': {
      const guide = ctx.guide.filter((g) => g.tripId === tripId),
        docs = ctx.documents.filter((d) => d.tripId === tripId);
      return {
        title: 'Traveler pack readiness',
        description:
          'Review missing content before publishing. No fabricated travel recommendations.',
        columns: ['Check', 'Status'],
        rows: [
          [
            'Itinerary',
            String(ctx.travel.items.filter((i) => i.tripId === tripId).length) +
              ' planned activities',
          ],
          [
            'Guide',
            guide.length +
              ' entries; ' +
              guide.filter((g) => !g.sourceUrl || !g.checkedOn).length +
              ' without full source/date',
          ],
          ['Attachments', docs.length + ' local files; review content before sharing'],
          ['Approved proposals', String(q.filter((p) => p.status === 'approved').length)],
        ],
        source: 'Selected travel file, guide and attachments',
      };
    }
    case 'explain':
      return explainTrip(ctx, tripId, input.today);
    case 'message': {
      const message = draftMessage(
        ctx.travel,
        customer,
        {kind: 'follow-up', tripId},
        ctx.proposals,
      );
      return {
        title: message.subject,
        description: message.body,
        columns: [],
        rows: [],
        source: 'Local customer language and trip; draft only, not sent',
      };
    }
    default:
      throw Error('Unsupported contextual tool.');
  }
}

const panelOf = (kind: 'payment' | 'service' | 'task'): TripSource['panel'] =>
  kind === 'task' ? 'activity' : 'reservations';
/** CO-01: why each attention item, quote and pack state exists, with the record behind it. Unknown stays unknown. */
function explainTrip(ctx: TripContext, tripId: string, today: string): TripAnswer {
  const t = ctx.travel.trips.find((x) => x.id === tripId)!;
  const eur = (n: number) => 'EUR ' + (n / 100).toFixed(2);
  const sources: TripSource[] = [];
  for (const a of deriveAlerts(ctx.travel, ctx.services, ctx.tasks, today, 30).filter(
    (a) => a.tripId === tripId,
  ))
    sources.push({
      kind: 'alert',
      id: a.id,
      label: a.title,
      why:
        a.kind === 'payment'
          ? `Installment due ${a.due} is not fully paid.`
          : a.kind === 'service'
            ? `Service is not confirmed and the trip starts ${t.start}.`
            : `Open task due ${a.due}.`,
      panel: panelOf(a.kind),
    });
  const lead = ctx.leads.find((l) => l.tripId === tripId);
  for (const p of ctx.proposals.filter((p) => p.tripId === tripId && !p.supersededBy)) {
    const budget = lead ? lead.budgetCents : null;
    const linked = ctx.leads.find((l) => l.proposalId === p.id);
    sources.push({
      kind: 'proposal',
      id: p.id,
      label: p.title + ' · ' + eur(p.amountCents),
      why: [
        p.status === 'approved' ? 'Approved for the customer.' : 'Draft: not approved yet.',
        budget === null || budget === 0
          ? 'Budget unknown: no comparison made.'
          : p.amountCents <= budget
            ? `Within the recorded budget of ${eur(budget)}.`
            : `Over the recorded budget of ${eur(budget)} by ${eur(p.amountCents - budget)}.`,
        linked ? 'Answers inquiry for ' + linked.destination + '.' : 'Not linked to an inquiry.',
      ].join(' '),
      panel: 'quotes',
    });
  }
  const unpublished =
    ctx.proposals.filter((p) => p.tripId === tripId && p.status === 'approved').length === 0;
  sources.push({
    kind: 'packet',
    id: tripId,
    label: 'Client pack',
    why: unpublished
      ? 'No approved quote yet, so a client pack cannot include a proposal.'
      : 'Approved content exists. Review the preview before publishing; publishing is manual.',
    panel: 'publication',
  });
  return {
    title: 'Why Atlas shows this',
    description:
      'Each line explains a record in this travel file. Open the panel to act on it; the copilot never changes data.',
    columns: ['Item', 'Why'],
    rows: sources.map((s) => [s.label, s.why]),
    source: 'Alerts, quotes, inquiry and pack state of this travel file only',
    sources,
  };
}

/** Typed, read-only tool contract (CO-01). The scope is one travel file of one customer; requests outside it are refused. */
export type TripToolRequest = {
  tool: TripAction;
  tripId: string;
  customerId?: string;
  input: {today: string; category?: string; query?: string; brand?: string; product?: string};
};
export type TripToolResult = {
  request: TripToolRequest;
  scope: {tripId: string; customerId: string};
  answer: TripAnswer;
  sources: TripSource[];
  writes: 0;
  modelCalls: 0;
};
export function runTripTool(ctx: TripContext, request: TripToolRequest): TripToolResult {
  const trip = ctx.travel.trips.find((x) => x.id === request.tripId);
  if (!trip) throw Error('Travel file not found.');
  if (request.customerId && request.customerId !== trip.customerId)
    throw Error(
      'This request is about another customer. Open that customer’s travel file instead.',
    );
  const answer = tripCopilot(ctx, request.tripId, request.tool, request.input);
  return {
    request,
    scope: {tripId: trip.id, customerId: trip.customerId},
    answer,
    sources: answer.sources ?? [],
    writes: 0,
    modelCalls: 0,
  };
}
