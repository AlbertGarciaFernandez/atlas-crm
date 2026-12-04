import {addTrip, type Travel} from './travel.ts';
import type {Proposal} from './documents.ts';
import {euroCents} from './documents.ts';
export const stages = ['new', 'qualified', 'proposal', 'won', 'lost'] as const;
export type Stage = (typeof stages)[number];
export const travelTypes = [
  'cruise',
  'theme-parks',
  'tailor-made',
  'accommodation',
  'other',
] as const;
export const inquiryProducts = [
  'disney',
  'universal',
  'cruise',
  'hotel',
  'flight',
  'transfer',
  'activity',
  'insurance',
  'other',
] as const;
export const inquiryBriefLimits = {dateFlexibility: 180, nextAction: 500} as const;
/** TASS-01 · Products whose request carries its own fields. Every value is optional text or a small count. */
export const productBlocks = {
  disney: [
    {key: 'parks', label: 'Disney parks or resort', kind: 'text'},
    {key: 'parkDays', label: 'Disney park days', kind: 'count'},
  ],
  universal: [
    {key: 'parks', label: 'Universal parks', kind: 'text'},
    {key: 'parkDays', label: 'Universal park days', kind: 'count'},
  ],
  cruise: [
    {key: 'line', label: 'Cruise line or ship', kind: 'text'},
    {key: 'cabin', label: 'Cabin type', kind: 'text'},
    {key: 'port', label: 'Departure port', kind: 'text'},
  ],
  other: [
    {key: 'interests', label: 'Tailor-made interests', kind: 'text'},
    {key: 'pace', label: 'Preferred pace', kind: 'text'},
  ],
} as const satisfies Record<
  string,
  readonly {key: string; label: string; kind: 'text' | 'count'}[]
>;
export type BlockProduct = keyof typeof productBlocks;
export type ProductDetails = Partial<Record<BlockProduct, Record<string, string>>>;
export const isBlockProduct = (p: string): p is BlockProduct => Object.hasOwn(productBlocks, p);
export type InquiryBrief = {
  products?: string[];
  type: (typeof travelTypes)[number];
  start: string;
  end: string;
  adults: number;
  children: number;
  /** One age (0–17) per child. Absent in older inquiries: shown as "ages unknown", never guessed. */
  childAges?: number[];
  productDetails?: ProductDetails;
  departure: string;
  preferences: string;
  dateFlexibility?: string;
  nextAction?: string;
};
type TripSourcingDefaults = {
  budgetCents: number;
  brief?: Pick<InquiryBrief, 'type' | 'start' | 'end' | 'adults' | 'children' | 'preferences'>;
};
type InquiryInput = {customerId: string; destination: string; budget: string; brief?: InquiryBrief};
/** One archive or reactivation, kept in order. Older data without history is shown from `archive` only, never inferred. */
export type ArchiveEvent = {
  action: 'archived' | 'restored';
  at: string;
  reason: string;
  previousStage?: Stage;
};
export type Lead = {
  archiveHistory?: ArchiveEvent[];
  receivedAt?: string;
  source?: string;
  archive?: {
    reason: string;
    tags: string[];
    at: string;
    reviewDate: string | null;
    previousStage: Stage;
    restoredAt?: string;
  };
  brief?: InquiryBrief;
  tripSourcing?: TripSourcingDefaults;
  id: string;
  customerId: string;
  destination: string;
  budgetCents: number;
  stage: Stage;
  tripId: string | null;
  proposalId: string | null;
};
export type SalesContext = {travel: Travel; proposals: Proposal[]};
const transitions: Record<Stage, Stage[]> = {
  new: ['qualified', 'lost'],
  qualified: ['proposal', 'lost'],
  proposal: ['qualified', 'won', 'lost'],
  won: [],
  lost: ['qualified'],
};
function lead(rows: Lead[], id: string) {
  const r = rows.find((x) => x.id === id);
  if (!r) throw Error('Lead not found.');
  return r;
}
function inquiryFields(travel: Travel, input: InquiryInput) {
  if (!travel.customers.some((c) => c.id === input.customerId))
    throw Error('Inquiry customer not found.');
  const destination = input.destination.trim();
  if (!destination || destination.length > 180) throw Error('Invalid inquiry destination.');
  const budgetCents = euroCents(input.budget.trim());
  if (budgetCents <= 0) throw Error('Budget must be positive.');
  const brief = input.brief ? validateBrief(input.brief) : undefined;
  return {destination, budgetCents, ...(brief ? {brief} : {})};
}
export function createLead(
  rows: Lead[],
  ctx: SalesContext,
  input: InquiryInput & {id: string; receivedAt?: string; source?: string},
): Lead[] {
  if (!input.id || rows.some((l) => l.id === input.id)) throw Error('Invalid lead.');
  const fields = inquiryFields(ctx.travel, input);
  if (
    (input.receivedAt && !Number.isFinite(Date.parse(input.receivedAt))) ||
    (input.source?.length ?? 0) > 100
  )
    throw Error('Invalid inquiry source metadata.');
  return [
    ...rows,
    {
      id: input.id,
      customerId: input.customerId,
      ...fields,
      stage: 'new',
      tripId: null,
      proposalId: null,
      ...(input.receivedAt ? {receivedAt: input.receivedAt} : {}),
      ...(input.source ? {source: input.source.trim()} : {}),
    },
  ];
}
export function updateInquiry(
  rows: Lead[],
  ctx: SalesContext,
  id: string,
  input: InquiryInput & {brief: InquiryBrief},
): Lead[] {
  const l = lead(rows, id);
  if (isArchived(l)) throw Error('Restore the inquiry before editing its brief.');
  if (l.customerId !== input.customerId) throw Error('Cannot change the inquiry customer.');
  const fields = inquiryFields(ctx.travel, input);
  // Already-linked workspaces may predate the snapshot. Preserve the defaults they were using before this edit.
  return rows.map((x) =>
    x.id === id
      ? {...l, ...fields, ...(l.tripId ? {tripSourcing: tripSourcingDefaults(l)} : {})}
      : x,
  );
}
export function tripSourcingDefaults({
  tripSourcing,
  budgetCents,
  brief,
}: Lead): TripSourcingDefaults {
  if (tripSourcing) return tripSourcing;
  if (!brief) return {budgetCents};
  const {type, start, end, adults, children, preferences} = brief;
  return {budgetCents, brief: {type, start, end, adults, children, preferences}};
}
export function attachProposal(
  rows: Lead[],
  ctx: SalesContext,
  id: string,
  proposalId: string,
): Lead[] {
  const l = lead(rows, id),
    p = ctx.proposals.find((x) => x.id === proposalId),
    t = ctx.travel.trips.find((x) => x.id === p?.tripId);
  if (
    isArchived(l) ||
    !['qualified', 'proposal'].includes(l.stage) ||
    !p ||
    p.supersededBy ||
    !t ||
    t.customerId !== l.customerId ||
    (l.tripId !== null && l.tripId !== t.id) ||
    rows.some((x) => x.id !== id && x.proposalId === proposalId)
  )
    throw Error('Proposal must belong to this customer and be unused.');
  return rows.map((x) => (x.id === id ? {...x, proposalId: p.id, tripId: t.id} : x));
}
export function moveLead(rows: Lead[], ctx: SalesContext, id: string, to: Stage): Lead[] {
  const l = lead(rows, id);
  if (isArchived(l) || !transitions[l.stage].includes(to)) throw Error('Invalid stage transition.');
  const p = ctx.proposals.find((x) => x.id === l.proposalId),
    t = ctx.travel.trips.find((x) => x.id === l.tripId);
  if (to === 'proposal' || to === 'won') {
    if (!p || p.supersededBy || !t || p.tripId !== t.id || t.customerId !== l.customerId)
      throw Error('Attach a matching proposal before advancing.');
  }
  if (
    to === 'won' &&
    (p?.status !== 'approved' ||
      !ctx.travel.bookings.some(
        (b) => b.tripId === t?.id && (!tripSourcingDefaults(l).brief || b.proposalId === p?.id),
      ))
  )
    throw Error('Won requires an internally approved proposal and a recorded example booking.');
  return rows.map((x) => (x.id === id ? {...x, stage: to} : x));
}
export function nextStages(stage: Stage): Stage[] {
  return [...transitions[stage]];
}
export function seedLeads(travel: Travel): Lead[] {
  // Do not assume older local workspaces contain the showcase customers.
  const candidates = [
    ['c1', 'Orlando', '6500'],
    ['c2', 'Japan', '5800'],
    ['c3', 'Mediterranean cruise', '3500'],
    ['c4', 'Disneyland Paris', '2200'],
  ];
  return candidates
    .filter(([id]) => travel.customers.some((c) => c.id === id))
    .map(([customerId, destination, budget], i) => ({
      id: 'lead-demo-' + i,
      customerId,
      destination,
      budgetCents: euroCents(budget),
      stage: 'new',
      tripId: null,
      proposalId: null,
    }));
}
export function businessMetrics(
  travel: Travel,
  leads: Lead[],
  proposals: Proposal[],
  links: {netCents: string | null; proposalId: string}[],
) {
  const total = travel.bookings.reduce((n, b) => n + b.total, 0),
    paid = travel.bookings.reduce((n, b) => n + b.paid, 0);
  const open = leads.filter((l) => !['won', 'lost'].includes(l.stage) && !isArchived(l));
  const seen = new Set<string>();
  let estimated = 0n,
    unknown = 0;
  for (const link of links) {
    if (
      seen.has(link.proposalId) ||
      !proposals.some((p) => p.id === link.proposalId && !p.supersededBy)
    )
      continue;
    seen.add(link.proposalId);
    if (link.netCents === null) {
      unknown++;
      continue;
    }
    if (!/^\d+$/.test(link.netCents)) {
      unknown++;
      continue;
    }
    estimated += BigInt(link.netCents);
  }
  return {
    bookingValue: total,
    paid,
    outstanding: total - paid,
    openBudget: open.reduce((n, l) => n + l.budgetCents, 0),
    openCount: open.length,
    won: leads.filter((l) => l.stage === 'won' && !isArchived(l)).length,
    lost: leads.filter((l) => l.stage === 'lost' && !isArchived(l)).length,
    proposalValue: currentProposalValue(proposals, travel),
    estimatedCommission: estimated.toString(),
    unknownCommission: unknown,
    stageCounts: stages.map((stage) => ({
      stage,
      count: leads.filter((l) => l.stage === stage && !isArchived(l)).length,
    })),
  };
}

function validateBrief(b: InquiryBrief): InquiryBrief {
  const date = (v: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v;
  if (
    !travelTypes.includes(b.type) ||
    !date(b.start) ||
    !date(b.end) ||
    b.end < b.start ||
    !Number.isInteger(b.adults) ||
    b.adults < 1 ||
    b.adults > 99 ||
    !Number.isInteger(b.children) ||
    b.children < 0 ||
    b.children > 99 ||
    b.departure.trim().length > 180 ||
    b.preferences.trim().length > 2000
  )
    throw Error('Invalid inquiry dates, traveler counts or preferences.');
  const products = [...new Set(b.products ?? [])];
  if (products.some((p) => !inquiryProducts.some((option) => option === p)))
    throw Error('Invalid inquiry product selection.');
  const childAges = b.childAges?.length ? b.childAges : undefined;
  if (
    childAges &&
    (childAges.length !== b.children ||
      childAges.some((a) => !Number.isInteger(a) || a < 0 || a > 17))
  )
    throw Error('Give one age between 0 and 17 for each child.');
  const productDetails = validateProductDetails(b.productDetails ?? {}, products);
  const dateFlexibility = b.dateFlexibility?.trim(),
    nextAction = b.nextAction?.trim();
  if ((dateFlexibility?.length ?? 0) > inquiryBriefLimits.dateFlexibility)
    throw Error('Inquiry date flexibility is too long.');
  if ((nextAction?.length ?? 0) > inquiryBriefLimits.nextAction)
    throw Error('Inquiry next action is too long.');
  const {type, start, end, adults, children} = b;
  return {
    type,
    start,
    end,
    adults,
    children,
    products,
    ...(childAges ? {childAges} : {}),
    ...(productDetails ? {productDetails} : {}),
    departure: b.departure.trim(),
    preferences: b.preferences.trim(),
    ...(dateFlexibility ? {dateFlexibility} : {}),
    ...(nextAction ? {nextAction} : {}),
  };
}
/** Keep only the fields of selected block products; empty blocks are dropped so a cleared block leaves no trace. */
function validateProductDetails(
  details: ProductDetails,
  products: string[],
): ProductDetails | undefined {
  const out: ProductDetails = {};
  for (const [product, values] of Object.entries(details)) {
    if (!isBlockProduct(product)) throw Error('Invalid inquiry product selection.');
    if (!products.includes(product) || !values) continue;
    const block: Record<string, string> = {};
    for (const [key, raw] of Object.entries(values)) {
      const field = productBlocks[product].find((f) => f.key === key);
      if (!field || typeof raw !== 'string') throw Error('Invalid product request field.');
      const v = raw.trim();
      if (!v) continue;
      if (v.length > 120) throw Error(`${field.label} is too long (max 120 characters).`);
      if (field.kind === 'count' && (!/^\d{1,2}$/.test(v) || Number(v) < 1 || Number(v) > 30))
        throw Error(`${field.label} must be a whole number between 1 and 30.`);
      block[key] = v;
    }
    if (Object.keys(block).length) out[product] = block;
  }
  return Object.keys(out).length ? out : undefined;
}
/** Readable lines for the inbox and cards: "Disney: Magic Kingdom · 4 park days". */
export function describeProductDetails(details?: ProductDetails): string[] {
  return Object.entries(details ?? {}).flatMap(([product, values]) =>
    isBlockProduct(product) && values
      ? [
          product +
            ': ' +
            productBlocks[product]
              .filter((f) => values[f.key])
              .map((f) =>
                f.kind === 'count' ? `${values[f.key]} ${f.label.toLowerCase()}` : values[f.key],
              )
              .join(' · '),
        ]
      : [],
  );
}
export function describeChildren(b: Pick<InquiryBrief, 'children' | 'childAges'>): string {
  if (!b.children) return 'no children';
  return b.childAges?.length
    ? `${b.children} child(ren) aged ${b.childAges.join(', ')}`
    : `${b.children} child(ren), ages unknown`;
}
export function createTripFromInquiry(
  rows: Lead[],
  travel: Travel,
  leadId: string,
  tripId: string,
) {
  const l = lead(rows, leadId);
  if (isArchived(l) || l.tripId || !l.brief || !['new', 'qualified'].includes(l.stage))
    throw Error('An unlinked open inquiry with travel dates is required.');
  const brief = validateBrief(l.brief);
  const next = addTrip(travel, tripId, l.customerId, l.destination, brief.start, brief.end);
  return {
    travel: next,
    leads: rows.map((x) =>
      x.id === l.id
        ? {
            ...x,
            stage: 'qualified' as const,
            tripId,
            tripSourcing: tripSourcingDefaults({...l, brief}),
          }
        : x,
    ),
  };
}
export function linkNewDraft(
  rows: Lead[],
  ctx: SalesContext,
  tripId: string,
  proposalId: string,
  previousId?: string,
): Lead[] {
  const candidates = rows.filter(
    (l) =>
      !isArchived(l) &&
      l.tripId === tripId &&
      ['qualified', 'proposal'].includes(l.stage) &&
      (l.proposalId === null || (previousId && l.proposalId === previousId)),
  );
  if (candidates.length !== 1) return rows;
  const l = candidates[0],
    linked = attachProposal(rows, ctx, l.id, proposalId);
  return l.stage === 'qualified' ? moveLead(linked, ctx, l.id, 'proposal') : linked;
}

/** An offer group is mutually exclusive; never add all its alternatives as revenue. */
export function currentProposalValue(proposals: Proposal[], travel: Travel) {
  const groups = new Map<string, number>();
  let standalone = 0;
  for (const p of proposals.filter((p) => !p.supersededBy)) {
    if (!p.offerGroupId) {
      standalone += p.amountCents;
      continue;
    }
    const booked = proposals.find(
      (q) =>
        q.offerGroupId === p.offerGroupId && travel.bookings.some((b) => b.proposalId === q.id),
    );
    groups.set(
      p.offerGroupId,
      booked ? booked.amountCents : Math.max(groups.get(p.offerGroupId) ?? 0, p.amountCents),
    );
  }
  return standalone + [...groups.values()].reduce((a, b) => a + b, 0);
}

export function isArchived(l: Lead) {
  return !!l.archive && !l.archive.restoredAt;
}
export function archiveLead(
  rows: Lead[],
  id: string,
  input: {reason: string; tags: string[]; reviewDate: string | null; at: string},
): Lead[] {
  const l = lead(rows, id),
    reason = input.reason.trim(),
    tags = [...new Set(input.tags.map((t) => t.trim()).filter(Boolean))];
  if (
    isArchived(l) ||
    l.stage === 'won' ||
    !reason ||
    reason.length > 500 ||
    tags.length > 10 ||
    tags.some((t) => t.length > 50) ||
    !Number.isFinite(Date.parse(input.at))
  )
    throw Error('Invalid archive request.');
  if (
    input.reviewDate &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(input.reviewDate) ||
      !Number.isFinite(Date.parse(input.reviewDate)) ||
      new Date(input.reviewDate).toISOString().slice(0, 10) !== input.reviewDate)
  )
    throw Error('Invalid review date.');
  return rows.map((x) =>
    x.id === id
      ? {
          ...x,
          archive: {
            reason,
            tags,
            at: input.at,
            reviewDate: input.reviewDate,
            previousStage: x.stage,
          },
          archiveHistory: [
            ...(x.archiveHistory ?? []),
            {action: 'archived', at: input.at, reason, previousStage: x.stage},
          ],
        }
      : x,
  );
}
/** Reactivate the same inquiry (same ID, stage, links). It grants no marketing consent and creates no new file. */
export function restoreLead(rows: Lead[], id: string, at: string, reason = ''): Lead[] {
  const l = lead(rows, id),
    why = reason.trim();
  if (!isArchived(l) || !Number.isFinite(Date.parse(at)))
    throw Error('Archived inquiry not found.');
  if (why.length > 500) throw Error('Reactivation reason is too long.');
  return rows.map((x) =>
    x.id === id
      ? {
          ...x,
          archive: {...x.archive!, restoredAt: at},
          archiveHistory: [...(x.archiveHistory ?? []), {action: 'restored', at, reason: why}],
        }
      : x,
  );
}
