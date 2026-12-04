// DEMO-02 · The twelve demo stories, built only through domain commands (no hand-written states).
// Dates are offsets from the scenario reference date; IDs are stable UUIDs derived from the seed and a
// story-local name, so the same input gives the same records. All people, companies, references and
// amounts are fictional. Suppliers used for bookings are fictional examples, never the public catalog.
import {acceptAndBook, type Acceptance} from './application/booking.ts';
import {saveCustomer} from './customers.ts';
import {createCampaignDraft, campaignAudience, type CampaignDraft} from './agency-automation.ts';
import {addCompanion, type Companion} from './companions.ts';
import {addDays} from './dates.ts';
import {exampleQuote, type Supplier, type Workspace} from './demo-model.ts';
import type {Rule} from './commercial.ts';
import {setRateScope} from './rate-rules.ts';
import {addLocalAgreement} from './supplier-agreements.ts';
import {fillPlanningAssumptions} from './planning-assumptions.ts';
import {approveProposal, type Proposal} from './documents.ts';
import {approveOffer, createOffer} from './offers.ts';
import {
  addTraveler,
  createDetailedProposal,
  type LineInput,
  type Traveler,
} from './reservations.ts';
import {
  archiveLead,
  attachProposal,
  createLead,
  createTripFromInquiry,
  moveLead,
  type InquiryBrief,
  type Lead,
} from './sales.ts';
import {createService, updateService, type Service} from './services.ts';
import {addItem, recordPayment, type ItemDetails, type Travel} from './travel.ts';
import {
  confirmCommission,
  reconcileCommission,
  recordCommissionReceipt,
  type CommissionRecord,
} from './commission-ledger.ts';
import {createTask, type Task} from './followup.ts';
import {composeCommunication} from './communications.ts';
import type {Communication} from './customers.ts';
import {
  createClientPacket,
  packetFingerprint,
  previewClientPacket,
  saveGuide,
  type ClientPacket,
  type GuideEntry,
} from './client-experience.ts';
import {attachDocument, type TripDocument} from './trip-documents.ts';
import {syntheticPdf} from './synthetic-pdf.ts';

export const storyKeys = [
  'orlando',
  'mediterranean',
  'japan',
  'paris',
  'virgin',
  'mexico',
  'australia',
  'archived',
  'overdue',
  'commission',
  'confirmation',
  'lost',
] as const;
export type StoryKey = (typeof storyKeys)[number];
export const storyTitles: Record<StoryKey, string> = {
  orlando: 'Orlando Family Adventure',
  mediterranean: 'Mediterranean Cruise',
  japan: 'Japan Grand Tour',
  paris: 'Disneyland Paris',
  virgin: 'Adults-only Caribbean Cruise',
  mexico: 'Mexico & Caribbean',
  australia: 'Australia Discovery',
  archived: 'Archived Opportunity',
  overdue: 'Payment Overdue',
  commission: 'Commission Settlement',
  confirmation: 'Document Confirmation',
  lost: 'Lost Opportunity',
};

export type StoryWorkspace = Workspace & {
  travel: Travel;
  leads: Lead[];
  proposals: Proposal[];
  acceptances: Acceptance[];
  services: Service[];
  travelers: Traveler[];
  tasks: Task[];
  communications: Communication[];
  commissionLedger: CommissionRecord[];
  guideEntries: GuideEntry[];
  clientPackets: ClientPacket[];
  tripDocuments: TripDocument[];
  commercialLinks: {
    proposalId: string;
    supplierId: string;
    supplierName: string;
    priceCents: string;
    netCents: string | null;
  }[];
  rules: Rule[];
  companions: Companion[];
  campaignDrafts: CampaignDraft[];
};

/** A stable UUID (version 4 layout) from a name: two FNV-1a lanes stretched to 128 bits. */
export function stableId(name: string): string {
  let h = '';
  for (let lane = 0; lane < 4; lane++) {
    let x = (0x811c9dc5 ^ (lane * 0x9e3779b1)) >>> 0;
    for (let i = 0; i < name.length; i++) x = Math.imul(x ^ name.charCodeAt(i), 16777619) >>> 0;
    h += x.toString(16).padStart(8, '0');
  }
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Invented partner suppliers with the agency's own agreement for each (the public catalog never gets terms).
 * `until` is the last booking day of the agreement, in days from the reference date: Caminara is due for renewal.
 * Brisa's rate is only estimated (no signed scope), so it is never used for an estimate.
 */
export const fictionalSuppliers = [
  {
    key: 'parks',
    name: 'Velaro Parks Wholesale',
    category: 'Theme parks',
    score: 88,
    agreement: {
      product: 'Theme park packages',
      gross: '10',
      share: '80',
      until: 160,
      terms: 'Paid 30 days after travel',
      ref: 'VPW-ES-2026',
    },
  },
  {
    key: 'cruise',
    name: 'Nautilia Cruise Partners',
    category: 'Cruise',
    score: 82,
    agreement: {
      product: 'Cruise fares',
      gross: '12',
      share: '80',
      until: 240,
      terms: 'Paid 45 days after disembarkation',
      ref: 'NCP-AG-114',
    },
  },
  {
    key: 'tours',
    name: 'Caminara Tours',
    category: 'Tour operator',
    score: 79,
    agreement: {
      product: 'Tours and hotels',
      gross: '15',
      share: '80',
      until: 21,
      terms: 'Monthly statement, paid within 30 days',
      ref: 'CT-2025-07',
    },
  },
  {
    key: 'hotels',
    name: 'Altamar Hotels Collection',
    category: 'Accommodation',
    score: 84,
    agreement: {
      product: 'Hotel stays',
      gross: '9',
      share: '80',
      until: 300,
      terms: 'Paid after check-out',
      ref: 'AHC-ES-09',
    },
  },
  {
    key: 'transfers',
    name: 'Brisa Transfers',
    category: 'Transport',
    score: null,
    agreement: {
      product: 'Airport transfers',
      gross: '10',
      share: '80',
      until: null,
      terms: 'To be agreed',
      ref: 'Rate card received by email',
    },
  },
  {
    key: 'sailings',
    name: 'Bahia Azul Cruises',
    category: 'Cruise',
    score: 76,
    agreement: {
      product: 'Cruise fares',
      gross: '11',
      share: '80',
      until: 200,
      terms: 'Paid 30 days after disembarkation',
      ref: 'BAC-ES-11',
    },
  },
] as const;
type PartnerKey = (typeof fictionalSuppliers)[number]['key'];

/** Commercial profile of each invented partner: description, products, destinations, specialties. */
const partnerProfiles: Record<PartnerKey, [string, string[], string[], string[]]> = {
  parks: [
    'Wholesaler of theme park tickets and hotel packages for family travel.',
    ['Park tickets', 'Theme park packages', 'Park hotels'],
    ['Orlando', 'Paris', 'Salou'],
    ['Families', 'Groups'],
  ],
  cruise: [
    'Cruise consolidator with group space on Mediterranean and Northern Europe sailings.',
    ['Cruise fares', 'Shore excursions', 'Pre and post stays'],
    ['Mediterranean', 'Norway', 'Caribbean'],
    ['Family cruises', 'Honeymoons'],
  ],
  sailings: [
    'Cruise agency specialised in family sailings with flexible deposits.',
    ['Cruise fares', 'Family cabins', 'Drinks packages'],
    ['Mediterranean', 'Canary Islands', 'Norway'],
    ['Family cruises', 'First-time cruisers'],
  ],
  tours: [
    'Tour operator for escorted and tailor-made itineraries.',
    ['Escorted tours', 'Tailor-made trips', 'Hotels'],
    ['Italy', 'Japan', 'Morocco'],
    ['Small groups', 'Culture'],
  ],
  hotels: [
    'Hotel collection with negotiated agency rates in city and beach destinations.',
    ['Hotel stays', 'City breaks', 'Resorts'],
    ['Spain', 'Portugal', 'Austria'],
    ['Boutique hotels', 'Couples'],
  ],
  transfers: [
    'Private and shared airport transfers with meet and greet.',
    ['Airport transfers', 'Private drivers'],
    ['Spain', 'Italy', 'Greece'],
    ['Families', 'Late arrivals'],
  ],
};

type Ctx = {
  ws: StoryWorkspace;
  R: string;
  id: (name: string) => string;
  at: (days: number, time?: string) => string;
  day: (days: number) => string;
};

function context(ws: StoryWorkspace, referenceDate: string, seed: number): Ctx {
  return {
    ws,
    R: referenceDate,
    id: (name) => stableId(`atlas-demo:${seed}:${name}`),
    day: (days) => addDays(referenceDate, days),
    at: (days, time = '10:00') => `${addDays(referenceDate, days)}T${time}:00.000Z`,
  };
}
const sup = (c: Ctx, key: PartnerKey) => c.id('supplier-' + key);

function customer(
  c: Ctx,
  key: string,
  first: string,
  last: string,
  n: number,
  extra: {preferences?: string; tags?: string[]; consent?: boolean} = {},
) {
  const id = c.id('customer-' + key);
  c.ws.travel = saveCustomer(c.ws.travel, id, {
    firstName: first,
    lastName: last,
    email: `${key}@example.invalid`,
    phone: `+3460000${String(300 + n).padStart(4, '0')}`,
    country: 'ES',
    language: 'es',
    newsletterConsent: extra.consent ?? false,
    status: 'active',
    notes: '',
    preferences: extra.preferences ?? '',
    origin: 'Website',
    tags: extra.tags ?? [],
  });
  return id;
}
const ctxOf = (c: Ctx) => ({travel: c.ws.travel, proposals: c.ws.proposals});

function inquiry(
  c: Ctx,
  key: string,
  customerId: string,
  destination: string,
  budget: string,
  brief: InquiryBrief,
  receivedDays: number,
  source = 'Website',
) {
  const id = c.id('lead-' + key);
  c.ws.leads = createLead(c.ws.leads, ctxOf(c), {
    id,
    customerId,
    destination,
    budget,
    brief,
    receivedAt: c.at(receivedDays, '09:30'),
    source,
  });
  return id;
}
/** Inquiry → trip (qualified) using the conversion the agent would use. */
function tripFrom(c: Ctx, key: string, leadId: string) {
  const tripId = c.id('trip-' + key);
  const r = createTripFromInquiry(c.ws.leads, c.ws.travel, leadId, tripId);
  c.ws.travel = r.travel;
  c.ws.leads = r.leads;
  return tripId;
}
function quote(
  c: Ctx,
  key: string,
  tripId: string,
  title: string,
  lines: LineInput[],
  extra: {inclusions?: string; exclusions?: string; approve?: boolean} = {},
) {
  const id = c.id('quote-' + key);
  c.ws.proposals = createDetailedProposal(c.ws.proposals, c.ws.travel, {
    id,
    tripId,
    title,
    lines,
    inclusions: extra.inclusions ?? '',
    exclusions: extra.exclusions ?? '',
  });
  if (extra.approve !== false) c.ws.proposals = approveProposal(c.ws.proposals, id);
  return id;
}
function toProposalStage(c: Ctx, leadId: string, proposalId: string) {
  c.ws.leads = attachProposal(c.ws.leads, ctxOf(c), leadId, proposalId);
  c.ws.leads = moveLead(c.ws.leads, ctxOf(c), leadId, 'proposal');
}
function book(
  c: Ctx,
  key: string,
  proposalId: string,
  supplier: string,
  plan: {
    deposit: string;
    depositDue: number;
    balanceDue: number;
    installments?: number;
    acceptedDays: number;
  },
) {
  const r = acceptAndBook(c.ws, c.ws.travel, {
    acceptanceId: c.id('acceptance-' + key),
    bookingId: c.id('booking-' + key),
    proposalId,
    supplierId: supplier,
    reference: 'BK-' + key.toUpperCase().slice(0, 10),
    deposit: plan.deposit,
    depositDue: c.day(plan.depositDue),
    balanceDue: c.day(plan.balanceDue),
    installmentCount: plan.installments ?? 1,
    source: 'email',
    effectiveDate: c.day(plan.acceptedDays),
    recordedAt: c.at(plan.acceptedDays, '12:00'),
  });
  c.ws = Object.assign(c.ws, r.workspace);
  const bookingId = c.id('booking-' + key);
  estimate(c, proposalId, supplier, bookingId);
  return bookingId;
}
/** The commission estimate of a booked quote, from the supplier's signed agreement (same math as a manual quote). */
function estimate(c: Ctx, proposalId: string, supplierId: string, bookingId: string) {
  const partner = fictionalSuppliers.find((p) => sup(c, p.key) === supplierId);
  const booking = c.ws.travel.bookings.find((b) => b.id === bookingId)!;
  if (!partner || partner.agreement.until === null) return;
  const euros = (booking.total / 100).toFixed(2);
  const q = exampleQuote(euros, euros, partner.agreement.gross, partner.agreement.share);
  c.ws.commercialLinks = [
    ...c.ws.commercialLinks,
    {
      proposalId,
      supplierId,
      supplierName: partner.name,
      priceCents: q.priceCents.toString(),
      netCents: q.netCents?.toString() ?? null,
    },
  ];
}
function pay(c: Ctx, bookingId: string, amount: string, days: number, ref: string) {
  c.ws.travel = recordPayment(c.ws.travel, bookingId, amount, c.at(days, '15:00'), 'RCPT-' + ref);
}
const L = (id: string, description: string, quantity: number, unit: string): LineInput => ({
  id,
  description,
  quantity,
  unit,
});
const d = (time: string, location: string, transport = '', notes = ''): ItemDetails => ({
  time,
  location,
  transport,
  notes,
});
function items(c: Ctx, key: string, tripId: string, rows: [number, string, ItemDetails][]) {
  const trip = c.ws.travel.trips.find((t) => t.id === tripId)!;
  rows.forEach(([offset, title, details], i) => {
    c.ws.travel = addItem(
      c.ws.travel,
      c.id(`item-${key}-${i}`),
      tripId,
      addDays(trip.start, offset),
      title,
      details,
    );
  });
}
function service(
  c: Ctx,
  key: string,
  tripId: string,
  input: {
    kind: Service['kind'];
    title: string;
    dayOffset: number;
    deadlineOffset: number;
    bookingId?: string;
    status?: Service['status'];
    reference?: string;
    details?: Service['details'];
  },
) {
  const trip = c.ws.travel.trips.find((t) => t.id === tripId)!;
  const id = c.id('service-' + key);
  c.ws.services = createService(c.ws.services, c.ws.travel, {
    id,
    tripId,
    kind: input.kind,
    title: input.title,
    date: addDays(trip.start, input.dayOffset),
    deadline: addDays(trip.start, input.deadlineOffset),
    bookingId: input.bookingId ?? null,
    reference: '',
    notes: '',
    ...(input.details ? {details: input.details} : {}),
  });
  // Walk the real transitions up to the requested status.
  const path: Service['status'][] = ['reserved', 'confirmed', 'issued'];
  const target = input.status ?? 'planned';
  for (const status of path) {
    if (target === 'planned' || target === 'cancelled') break;
    c.ws.services = updateService(c.ws.services, c.ws.travel, id, {
      status,
      bookingId: input.bookingId ?? null,
      reference: status === 'reserved' ? '' : (input.reference ?? 'CONF-' + key.toUpperCase()),
      at: c.at(path.indexOf(status) - 3), // reserved R-3, confirmed R-2, issued R-1: after every acceptance
    });
    if (status === target) break;
  }
  return id;
}
function travelers(
  c: Ctx,
  key: string,
  tripId: string,
  people: [string, string, Traveler['type']][],
) {
  people.forEach(([firstName, lastName, type], i) => {
    c.ws.travelers = addTraveler(c.ws.travelers, c.ws.travel, {
      id: c.id(`traveler-${key}-${i}`),
      tripId,
      firstName,
      lastName,
      type,
    });
  });
}
function task(
  c: Ctx,
  key: string,
  customerId: string,
  tripId: string | null,
  title: string,
  dueDays: number,
  priority: Task['priority'] = 'normal',
) {
  c.ws.tasks = createTask(c.ws.tasks, c.ws.travel, {
    id: c.id('task-' + key),
    customerId,
    tripId,
    title,
    due: c.day(dueDays),
    priority,
  });
}
function note(
  c: Ctx,
  key: string,
  customerId: string,
  tripId: string | undefined,
  channel: Communication['channel'],
  summary: string,
  days: number,
) {
  c.ws.communications = composeCommunication(c.ws.communications, c.ws.travel, {
    id: c.id('comm-' + key),
    customerId,
    tripId,
    channel,
    summary,
    at: c.at(days, '11:00'),
    mode: 'record',
  });
}
const brief = (
  b: Partial<InquiryBrief> & Pick<InquiryBrief, 'type' | 'start' | 'end'>,
): InquiryBrief => ({adults: 2, children: 0, departure: 'Madrid', preferences: '', ...b});

const stories: Record<StoryKey, (c: Ctx) => void> = {
  orlando(c) {
    const cust = customer(c, 'rivera', 'Marta', 'Rivera', 1, {
      preferences: 'Theme parks, two children',
      tags: ['family', 'theme-park'],
      consent: true,
    });
    const lead = inquiry(
      c,
      'orlando',
      cust,
      'Orlando Family Adventure',
      '14000',
      brief({
        type: 'theme-parks',
        start: c.day(75),
        end: c.day(86),
        children: 2,
        childAges: [7, 10],
        products: ['disney', 'universal', 'hotel', 'flight'],
        productDetails: {
          disney: {parks: 'Magic Kingdom, EPCOT', parkDays: '4'},
          universal: {parks: 'Islands of Adventure', parkDays: '2'},
        },
        preferences: 'Pool hotel near the parks',
      }),
      -40,
    );
    const trip = tripFrom(c, 'orlando', lead);
    c.ws.proposals = createOffer(c.ws.proposals, c.ws.travel, {
      groupId: c.id('offer-orlando'),
      tripId: trip,
      title: 'Orlando parks',
      validUntil: c.day(20),
      options: [
        {
          id: c.id('quote-orlando-value'),
          label: 'Value',
          lines: [
            L('l1', 'Hotel nights (family room)', 11, '180'),
            L('l2', 'Park tickets per person', 4, '620'),
            L('l3', 'Return flights per person', 4, '780'),
          ],
          inclusions: 'Hotel, tickets, flights',
          exclusions: 'Meals, car hire',
        },
        {
          id: c.id('quote-orlando-premium'),
          label: 'Premium',
          lines: [
            L('l1', 'On-site resort nights (family suite)', 11, '340'),
            L('l2', 'Park tickets with express pass per person', 4, '890'),
            L('l3', 'Return flights per person', 4, '780'),
            L('l4', 'Private transfers', 2, '160'),
          ],
          inclusions: 'Resort, tickets with express pass, flights, transfers',
          exclusions: 'Meals',
        },
      ],
    });
    c.ws.proposals = approveOffer(c.ws.proposals, c.id('offer-orlando'));
    toProposalStage(c, lead, c.id('quote-orlando-value'));
    const b = book(c, 'orlando', c.id('quote-orlando-premium'), sup(c, 'parks'), {
      deposit: '2500',
      depositDue: -5,
      balanceDue: 45,
      installments: 2,
      acceptedDays: -10,
    });
    pay(c, b, '2500', -6, 'ORL-1');
    travelers(c, 'orlando', trip, [
      ['Marta', 'Rivera', 'adult'],
      ['Luis', 'Rivera', 'adult'],
      ['Ana', 'Rivera', 'child'],
      ['Pablo', 'Rivera', 'child'],
    ]);
    service(c, 'orlando-hotel', trip, {
      kind: 'hotel',
      title: 'On-site resort',
      dayOffset: 0,
      deadlineOffset: -30,
      bookingId: b,
      status: 'confirmed',
      details: {
        kind: 'hotel',
        checkIn: c.day(75),
        checkOut: c.day(86),
        room: 'Family suite',
        board: 'Room only',
      },
    });
    service(c, 'orlando-flight', trip, {
      kind: 'flight',
      title: 'Madrid – Orlando return',
      dayOffset: 0,
      deadlineOffset: -45,
      bookingId: b,
      status: 'reserved',
    });
    service(c, 'orlando-tickets', trip, {
      kind: 'park-ticket',
      title: 'Park tickets with express pass',
      dayOffset: 1,
      deadlineOffset: -14,
      bookingId: b,
      status: 'planned',
    });
    items(c, 'orlando', trip, [
      [0, 'Arrival and resort check-in', d('17:00', 'Orlando airport', 'Private transfer')],
      [1, 'Magic Kingdom', d('08:30', 'Magic Kingdom', 'Resort bus')],
      [2, 'EPCOT', d('09:00', 'EPCOT', 'Resort bus')],
      [4, 'Islands of Adventure', d('09:00', 'Universal Orlando', 'Taxi')],
      [11, 'Return flight', d('19:00', 'Orlando airport', 'Private transfer')],
    ]);
    task(c, 'orlando-tickets', cust, trip, 'Issue park tickets with express pass', 14, 'high');
    note(
      c,
      'orlando-accept',
      cust,
      trip,
      'email',
      'Customer chose the Premium option by email.',
      -10,
    );
  },
  mediterranean(c) {
    const cust = customer(c, 'costa', 'Elena', 'Costa', 2, {
      tags: ['couple', 'cruise'],
      consent: true,
    });
    const lead = inquiry(
      c,
      'mediterranean',
      cust,
      'Mediterranean Cruise',
      '6000',
      brief({
        type: 'cruise',
        start: c.day(50),
        end: c.day(57),
        products: ['cruise'],
        productDetails: {cruise: {cabin: 'Balcony', port: 'Barcelona'}},
      }),
      -35,
      'Email',
    );
    const trip = tripFrom(c, 'mediterranean', lead);
    c.ws.proposals = createOffer(c.ws.proposals, c.ws.travel, {
      groupId: c.id('offer-med'),
      tripId: trip,
      title: 'Western Mediterranean, 7 nights',
      validUntil: c.day(15),
      options: [
        {
          id: c.id('quote-med-interior'),
          label: 'Interior',
          lines: [
            L('l1', 'Cruise fare per person', 2, '1150'),
            L('l2', 'Port taxes per person', 2, '190'),
          ],
          inclusions: 'Full board, port taxes',
          exclusions: 'Drinks, excursions, gratuities',
        },
        {
          id: c.id('quote-med-balcony'),
          label: 'Balcony',
          lines: [
            L('l1', 'Cruise fare per person', 2, '1690'),
            L('l2', 'Port taxes per person', 2, '190'),
            L('l3', 'Drinks package per person', 2, '320'),
          ],
          inclusions: 'Full board, drinks package, port taxes',
          exclusions: 'Excursions, gratuities',
        },
      ],
    });
    c.ws.proposals = approveOffer(c.ws.proposals, c.id('offer-med'));
    toProposalStage(c, lead, c.id('quote-med-interior'));
    const b = book(c, 'mediterranean', c.id('quote-med-balcony'), sup(c, 'cruise'), {
      deposit: '800',
      depositDue: -2,
      balanceDue: 20,
      acceptedDays: -7,
    });
    pay(c, b, '800', -3, 'MED-1');
    service(c, 'med-cruise', trip, {
      kind: 'cruise',
      title: 'Western Mediterranean cruise',
      dayOffset: 0,
      deadlineOffset: -20,
      bookingId: b,
      status: 'confirmed',
      details: {
        kind: 'cruise',
        ship: 'Nautilia Aurora',
        cabin: 'Balcony',
        embark: c.day(50),
        disembark: c.day(57),
      },
    });
    c.ws.commissionLedger = confirmCommission(c.ws.travel, c.ws.commissionLedger, {
      bookingId: b,
      amount: '590',
      evidence: 'Supplier booking confirmation NCP-55817',
      at: c.at(-6),
      expectedAt: c.day(70),
    });
    items(c, 'mediterranean', trip, [
      [0, 'Embark in Barcelona', d('13:00', 'Barcelona cruise port', 'Taxi')],
      [2, 'Marseille', d('08:00', 'Marseille')],
      [4, 'Rome (Civitavecchia)', d('07:00', 'Civitavecchia')],
      [7, 'Disembark in Barcelona', d('08:00', 'Barcelona cruise port')],
    ]);
  },
  japan(c) {
    const cust = customer(c, 'tanaka', 'Sofía', 'Tanaka', 3, {
      preferences: 'Culture, food, rail travel',
      tags: ['couple', 'tailor-made'],
    });
    const lead = inquiry(
      c,
      'japan',
      cust,
      'Japan Grand Tour',
      '11000',
      brief({
        type: 'tailor-made',
        start: c.day(120),
        end: c.day(134),
        products: ['hotel', 'flight', 'activity', 'other'],
        productDetails: {other: {interests: 'Temples, food markets, rail', pace: 'Relaxed'}},
      }),
      -20,
    );
    const trip = tripFrom(c, 'japan', lead);
    const q = quote(
      c,
      'japan',
      trip,
      'Japan Grand Tour, 14 nights',
      [
        L('l1', 'Hotels Tokyo, Kyoto, Osaka (double)', 14, '230'),
        L('l2', 'Rail pass per person', 2, '420'),
        L('l3', 'Guided days', 3, '380'),
        L('l4', 'Return flights per person', 2, '1100'),
      ],
      {
        inclusions: 'Hotels with breakfast, rail pass, three guided days, flights',
        exclusions: 'Most meals, city taxes',
      },
    );
    toProposalStage(c, lead, q);
    items(c, 'japan', trip, [
      [0, 'Arrive in Tokyo', d('15:00', 'Haneda airport', 'Train')],
      [2, 'Asakusa and Ueno with guide', d('09:00', 'Tokyo', 'Metro')],
      [4, 'Shinkansen to Kyoto', d('10:00', 'Tokyo station', 'Train')],
      [5, 'Fushimi Inari early visit', d('07:00', 'Kyoto', 'Train')],
      [7, 'Nara day trip', d('09:30', 'Nara', 'Train')],
      [9, 'Osaka food tour', d('18:00', 'Osaka', 'Walk')],
      [12, 'Free day in Osaka', d('', 'Osaka')],
      [14, 'Return flight', d('11:00', 'Kansai airport', 'Train')],
    ]);
    for (const [i, kind, title, location, description] of [
      [
        0,
        'visit',
        'Senso-ji temple',
        'Asakusa, Tokyo',
        'Go before 8:00 to see the main hall without crowds; the Nakamise street shops open around 10:00.',
      ],
      [
        1,
        'transport',
        'Using the rail pass',
        'Japan',
        'Activate the pass at the airport office. Reserve Shinkansen seats at any ticket machine; Nozomi trains are not included.',
      ],
      [
        2,
        'restaurant',
        'Kuromon market',
        'Osaka',
        'Best at lunchtime on weekdays. Most stalls take cash; try grilled scallops and fresh tuna.',
      ],
    ] as const)
      c.ws.guideEntries = saveGuide(c.ws.guideEntries, c.ws.travel, {
        id: c.id(`guide-japan-${i}`),
        tripId: trip,
        kind,
        title,
        location,
        description,
        sourceUrl: '',
        checkedOn: c.day(-3),
      });
    const input = {
      travel: c.ws.travel,
      proposals: c.ws.proposals,
      guide: c.ws.guideEntries,
      documents: [],
      existing: c.ws.clientPackets,
      services: c.ws.services,
      tripId: trip,
      proposalIds: [q],
      documentIds: [],
      includeItinerary: true,
      includeGuide: true,
      includePayments: false,
      at: c.at(-1),
    };
    c.ws.clientPackets = [
      ...c.ws.clientPackets,
      createClientPacket({
        ...input,
        approved: true,
        reviewedFingerprint: packetFingerprint(previewClientPacket(input)),
      }),
    ];
    task(c, 'japan-follow', cust, trip, 'Call to review the Japan proposal', 3);
  },
  paris(c) {
    const cust = customer(c, 'moreno', 'Laura', 'Moreno', 4, {tags: ['family', 'theme-park']});
    const lead = inquiry(
      c,
      'paris',
      cust,
      'Disneyland Paris',
      '3600',
      brief({
        type: 'theme-parks',
        start: c.day(10),
        end: c.day(13),
        children: 1,
        childAges: [5],
        products: ['disney', 'hotel'],
        productDetails: {disney: {parks: 'Disneyland Park, Walt Disney Studios', parkDays: '2'}},
      }),
      -60,
    );
    const trip = tripFrom(c, 'paris', lead);
    const q = quote(c, 'paris', trip, 'Disneyland Paris long weekend', [
      L('l1', 'Disney hotel nights (family room)', 3, '310'),
      L('l2', '2-day park ticket per person', 3, '205'),
      L('l3', 'Train return per person', 3, '240'),
    ]);
    toProposalStage(c, lead, q);
    const b = book(c, 'paris', q, sup(c, 'parks'), {
      deposit: '600',
      depositDue: -45,
      balanceDue: -15,
      acceptedDays: -50,
    });
    pay(c, b, '600', -46, 'PAR-1');
    pay(
      c,
      b,
      String((c.ws.travel.bookings.find((x) => x.id === b)!.total - 60000) / 100),
      -16,
      'PAR-2',
    );
    service(c, 'paris-hotel', trip, {
      kind: 'hotel',
      title: 'Disney hotel',
      dayOffset: 0,
      deadlineOffset: -20,
      bookingId: b,
      status: 'issued',
      details: {
        kind: 'hotel',
        checkIn: c.day(10),
        checkOut: c.day(13),
        room: 'Family room',
        board: 'Breakfast',
      },
    });
    service(c, 'paris-tickets', trip, {
      kind: 'park-ticket',
      title: '2-day park tickets',
      dayOffset: 1,
      deadlineOffset: -10,
      bookingId: b,
      status: 'issued',
    });
    items(c, 'paris', trip, [
      [0, 'Train to Paris and check-in', d('08:15', 'Madrid', 'Train')],
      [1, 'Disneyland Park', d('09:30', 'Disneyland Park', 'Walk')],
      [2, 'Walt Disney Studios', d('09:30', 'Walt Disney Studios', 'Walk')],
      [3, 'Train home', d('16:00', 'Marne-la-Vallée', 'Train')],
    ]);
    c.ws.commissionLedger = confirmCommission(c.ws.travel, c.ws.commissionLedger, {
      bookingId: b,
      amount: '181.20',
      evidence: 'Supplier booking confirmation VPW-88213',
      at: c.at(-49),
      expectedAt: c.day(43),
    });
    task(c, 'paris-docs', cust, trip, 'Send travel documents and park tickets', 3, 'high');
  },
  virgin(c) {
    const cust = customer(c, 'navas', 'Irene', 'Navas', 5, {
      tags: ['couple', 'adults-only'],
      consent: true,
    });
    const lead = inquiry(
      c,
      'virgin',
      cust,
      'Adults-only Caribbean Cruise',
      '7500',
      brief({
        type: 'cruise',
        start: c.day(95),
        end: c.day(102),
        products: ['cruise', 'flight'],
        productDetails: {
          cruise: {
            line: 'Adults-only line',
            cabin: 'Sea terrace',
          },
        },
      }),
      -12,
      'Referral',
    );
    const trip = tripFrom(c, 'virgin', lead);
    const q = quote(
      c,
      'virgin',
      trip,
      'Adults-only Caribbean cruise, premium cabin',
      [
        L('l1', 'Cruise fare per person (sea terrace)', 2, '2450'),
        L('l2', 'Flights per person', 2, '850'),
        L('l3', 'Hotel night before sailing', 1, '220'),
      ],
      {
        inclusions: 'Cruise with dining, flights, one hotel night',
        exclusions: 'Excursions, insurance',
      },
    );
    toProposalStage(c, lead, q);
    task(c, 'virgin-follow', cust, trip, 'Follow up the premium cruise proposal', 7);
    note(
      c,
      'virgin-sent',
      cust,
      trip,
      'email',
      'Premium proposal shared; customer will confirm dates with work.',
      -2,
    );
  },
  mexico(c) {
    const cust = customer(c, 'garrido', 'Raúl', 'Garrido', 6, {tags: ['family']});
    const lead = inquiry(
      c,
      'mexico',
      cust,
      'Mexico & Caribbean',
      '9000',
      brief({
        type: 'tailor-made',
        start: c.day(150),
        end: c.day(164),
        children: 2,
        childAges: [12, 15],
        products: ['cruise', 'hotel', 'flight'],
        productDetails: {cruise: {cabin: 'Two connecting cabins'}},
        preferences: 'Riviera Maya stay plus a short Caribbean cruise',
      }),
      -8,
      'WhatsApp',
    );
    const trip = tripFrom(c, 'mexico', lead);
    task(c, 'mexico-quote', cust, trip, 'Prepare combined hotel and cruise quote', 5);
  },
  australia(c) {
    const cust = customer(c, 'ortega', 'Nuria', 'Ortega', 7, {preferences: 'Wildlife, road trips'});
    inquiry(
      c,
      'australia',
      cust,
      'Australia Discovery',
      '16000',
      brief({
        type: 'tailor-made',
        start: c.day(200),
        end: c.day(221),
        products: ['flight', 'hotel', 'activity', 'other'],
        productDetails: {other: {interests: 'Great Barrier Reef, Outback, Sydney', pace: 'Active'}},
        dateFlexibility: 'Any three weeks in that season',
        nextAction: 'Plan a rough route and call the customer',
      }),
      -3,
      'Website',
    );
  },
  archived(c) {
    const cust = customer(c, 'salas', 'Pedro', 'Salas', 8);
    const lead = inquiry(
      c,
      'archived',
      cust,
      'Iceland in winter',
      '5000',
      brief({
        type: 'tailor-made',
        start: c.day(60),
        end: c.day(66),
        products: ['hotel', 'activity'],
      }),
      -50,
      'Email',
    );
    c.ws.leads = archiveLead(c.ws.leads, lead, {
      reason: 'Customer postponed the trip to next year.',
      tags: ['postponed'],
      reviewDate: c.day(90),
      at: c.at(-30),
    });
  },
  overdue(c) {
    const cust = customer(c, 'vidal', 'Carmen', 'Vidal', 9, {tags: ['cruise']});
    const lead = inquiry(
      c,
      'overdue',
      cust,
      'Greek islands cruise',
      '4800',
      brief({type: 'cruise', start: c.day(25), end: c.day(32), products: ['cruise']}),
      -90,
      'Email',
    );
    const trip = tripFrom(c, 'overdue', lead);
    const q = quote(c, 'overdue', trip, 'Greek islands, 7 nights', [
      L('l1', 'Cruise fare per person', 2, '1700'),
      L('l2', 'Port taxes per person', 2, '200'),
    ]);
    toProposalStage(c, lead, q);
    const b = book(c, 'overdue', q, sup(c, 'cruise'), {
      deposit: '700',
      depositDue: -60,
      balanceDue: -5,
      acceptedDays: -70,
    });
    pay(c, b, '700', -61, 'OVD-1');
    service(c, 'overdue-cruise', trip, {
      kind: 'cruise',
      title: 'Greek islands cruise',
      dayOffset: 0,
      deadlineOffset: -10,
      bookingId: b,
      status: 'reserved',
      details: {
        kind: 'cruise',
        ship: 'Nautilia Breeze',
        cabin: 'Ocean view',
        embark: c.day(25),
        disembark: c.day(32),
      },
    });
    c.ws.commissionLedger = confirmCommission(c.ws.travel, c.ws.commissionLedger, {
      bookingId: b,
      amount: '364.80',
      evidence: 'Supplier booking confirmation NCP-55302',
      at: c.at(-69),
      expectedAt: c.day(77),
    });
    note(
      c,
      'overdue-remind',
      cust,
      trip,
      'phone',
      'Reminded the customer that the balance was due; will pay this week.',
      -2,
    );
  },
  commission(c) {
    const cust = customer(c, 'iglesias', 'Jorge', 'Iglesias', 10);
    const lead = inquiry(
      c,
      'commission',
      cust,
      'Lisbon and Porto',
      '3200',
      brief({
        type: 'tailor-made',
        start: c.day(-40),
        end: c.day(-33),
        products: ['hotel', 'activity'],
      }),
      -150,
    );
    const trip = tripFrom(c, 'commission', lead);
    const q = quote(c, 'commission', trip, 'Lisbon and Porto, 7 nights', [
      L('l1', 'Hotels (double)', 7, '210'),
      L('l2', 'Guided tours', 2, '150'),
    ]);
    toProposalStage(c, lead, q);
    const b = book(c, 'commission', q, sup(c, 'tours'), {
      deposit: '500',
      depositDue: -118,
      balanceDue: -60,
      acceptedDays: -120,
    });
    pay(c, b, '500', -119, 'COM-1');
    pay(
      c,
      b,
      String((c.ws.travel.bookings.find((x) => x.id === b)!.total - 50000) / 100),
      -61,
      'COM-2',
    );
    c.ws.commissionLedger = confirmCommission(c.ws.travel, c.ws.commissionLedger, {
      bookingId: b,
      amount: '260',
      evidence: 'Supplier commission statement CT-2026-11, line 14',
      at: c.at(-25),
      expectedAt: c.day(-5),
    });
    c.ws.commissionLedger = recordCommissionReceipt(c.ws.commissionLedger, {
      bookingId: b,
      amount: '150',
      reference: 'CT-REM-30418',
      at: c.at(-10),
    });
    // An earlier trip of the same customer, settled: confirmed, received and reconciled with the statement.
    const earlier = inquiry(
      c,
      'commission-rome',
      cust,
      'Rome city break',
      '1600',
      brief({type: 'other', start: c.day(-128), end: c.day(-124), products: ['hotel']}),
      -200,
      'Phone',
    );
    const rome = tripFrom(c, 'commission-rome', earlier);
    const rq = quote(c, 'commission-rome', rome, 'Rome, 4 nights', [
      L('l1', 'Hotel near Piazza Navona (double)', 4, '280'),
    ]);
    toProposalStage(c, earlier, rq);
    const rb = book(c, 'commission-rome', rq, sup(c, 'hotels'), {
      deposit: '1120',
      depositDue: -178,
      balanceDue: -178,
      acceptedDays: -180,
    });
    pay(c, rb, '1120', -179, 'ROM-1');
    items(c, 'commission-rome', rome, [
      [0, 'Flight to Rome and hotel check-in', d('14:00', 'Rome', 'Taxi')],
      [1, 'Vatican Museums', d('09:00', 'Vatican City', 'Walk')],
      [4, 'Flight home', d('18:00', 'Fiumicino airport', 'Train')],
    ]);
    c.ws.commissionLedger = confirmCommission(c.ws.travel, c.ws.commissionLedger, {
      bookingId: rb,
      amount: '80.64',
      evidence: 'Supplier commission statement AHC-2026-08, line 3',
      at: c.at(-100),
      expectedAt: c.day(-90),
    });
    c.ws.commissionLedger = recordCommissionReceipt(c.ws.commissionLedger, {
      bookingId: rb,
      amount: '80.64',
      reference: 'AHC-REM-7741',
      at: c.at(-92),
    });
    c.ws.commissionLedger = reconcileCommission(c.ws.commissionLedger, {
      bookingId: rb,
      statementReference: 'AHC-2026-08',
      statement: 'AHC-REM-7741;80,64',
      reviewed: true,
      at: c.at(-88),
    });
  },
  confirmation(c) {
    const cust = customer(c, 'blanco', 'Teresa', 'Blanco', 11);
    const lead = inquiry(
      c,
      'confirmation',
      cust,
      'Seville and Granada',
      '2800',
      brief({type: 'accommodation', start: c.day(40), end: c.day(45), products: ['hotel']}),
      -30,
    );
    const trip = tripFrom(c, 'confirmation', lead);
    const q = quote(c, 'confirmation', trip, 'Andalusia hotels, 5 nights', [
      L('l1', 'Hotel nights Seville (double)', 3, '190'),
      L('l2', 'Hotel nights Granada (double)', 2, '175'),
    ]);
    toProposalStage(c, lead, q);
    const b = book(c, 'confirmation', q, sup(c, 'tours'), {
      deposit: '300',
      depositDue: -5,
      balanceDue: 20,
      acceptedDays: -9,
    });
    pay(c, b, '300', -6, 'CNF-1');
    service(c, 'confirmation-hotel', trip, {
      kind: 'hotel',
      title: 'Hotel in Seville',
      dayOffset: 0,
      deadlineOffset: -15,
      bookingId: b,
      status: 'reserved',
      details: {
        kind: 'hotel',
        checkIn: c.day(40),
        checkOut: c.day(43),
        room: 'Double',
        board: 'Breakfast',
      },
    });
    // DEMO-04 · The supplier's confirmation arrives as a real PDF attachment. Attaching is not
    // verification: the service stays reserved until a person reviews this file in the trip.
    const pdf = syntheticPdf({
      title: 'Hotel booking confirmation',
      lines: [
        'Service: Hotel in Seville',
        `Date: ${c.day(40)}`,
        'Booking reference: SEV-4821',
        `Supplier: ${fictionalSuppliers[2].name}`,
        'Guest: Teresa Blanco',
        `Check-in: ${c.day(40)}   Check-out: ${c.day(43)}`,
        'Room: Double, breakfast included',
      ],
    });
    c.ws.tripDocuments = attachDocument(c.ws.tripDocuments, c.ws.travel, {
      id: c.id('document-confirmation-hotel'),
      tripId: trip,
      title: 'Seville hotel confirmation',
      kind: 'confirmation',
      fileName: 'seville-hotel-confirmation.pdf',
      file: new Blob([pdf], {type: 'application/pdf'}),
      createdAt: c.at(-1, '16:00'),
    });
    task(
      c,
      'confirmation-review',
      cust,
      trip,
      'Review the supplier confirmation for the Seville hotel',
      2,
      'high',
    );
  },
  lost(c) {
    const cust = customer(c, 'castro', 'Diego', 'Castro', 12);
    const lead = inquiry(
      c,
      'lost',
      cust,
      'New York city break',
      '2500',
      brief({type: 'other', start: c.day(30), end: c.day(35), products: ['flight', 'hotel']}),
      -25,
      'Website',
    );
    c.ws.leads = moveLead(c.ws.leads, ctxOf(c), lead, 'lost');
    note(
      c,
      'lost-why',
      cust,
      undefined,
      'note',
      'Customer booked directly with an airline package. Kept for history.',
      -15,
    );
  },
};

/** The rest of a working agency's book, so Full has realistic volume. Same commands as the stories. */
const people = (
  'Alba Serrano,Bruno Gil,Celia Ramos,David Molina,Eva Suárez,Fabio Ortiz,Gema Rubio,Hugo Marín,' +
  'Inés Cano,Javier Prieto,Karla Méndez,Leo Cabrera,Mónica Vega,Nico Fuentes,Olga Campos,' +
  'Pablo Nieto,Rosa Delgado,Sergio Peña,Tania Bravo,Unai Soto,Vera Lorenzo,Xavi Pardo,Yolanda Rey'
)
  .split(',')
  .map((n) => n.split(' ') as [string, string]);
const destinations = [
  'Rome long weekend',
  'Tenerife family week',
  'Norway fjords cruise',
  'Marrakech riads',
  'Vienna and Salzburg',
  'Maldives honeymoon',
  'Costa Rica nature route',
  'Scottish Highlands drive',
  'Canary Islands cruise',
  'Dubai stopover',
  'Kenya safari',
  'Amsterdam and Bruges',
];
function volume(c: Ctx) {
  const key = (i: number) => 'client-' + String(i + 1).padStart(2, '0');
  const cust = people.map(([first, last], i) =>
    customer(c, key(i), first, last, 20 + i, {
      tags: [['family', 'couple', 'cruise', 'tailor-made'][i % 4]],
      consent: i % 3 === 0,
    }),
  );
  const names = ['Alex', 'Clara', 'Mateo', 'Julia', 'Iker'];
  for (let i = 0; i < 61; i++) {
    const who = i % cust.length;
    c.ws.companions = addCompanion(c.ws.companions, c.ws.travel, {
      id: c.id('companion-' + i),
      customerId: cust[who],
      firstName: names[Math.floor(i / cust.length) + (who % 3)],
      lastName: people[who][1],
      type: i < cust.length ? 'adult' : 'child',
    });
  }
  // The main family's saved profiles, so their file shows who travels with them.
  (
    [
      ['Luis', 'adult'],
      ['Ana', 'child'],
      ['Pablo', 'child'],
      ['Nora', 'infant'],
    ] as const
  ).forEach(([firstName, type]) => {
    c.ws.companions = addCompanion(c.ws.companions, c.ws.travel, {
      id: c.id('companion-rivera-' + firstName),
      customerId: c.id('customer-rivera'),
      firstName,
      lastName: 'Rivera',
      type,
    });
  });
  // 32 more inquiries: 19 new, 5 lost, 2 qualified, 1 quoted and 5 booked.
  for (let i = 0; i < 32; i++) {
    const who = i % cust.length,
      destination = destinations[i % destinations.length],
      start = 40 + i * 6,
      stage = i < 5 ? 'won' : i < 6 ? 'proposal' : i < 8 ? 'qualified' : i < 13 ? 'lost' : 'new';
    const lead = inquiry(
      c,
      'volume-' + i,
      cust[who],
      destination,
      String(1800 + (i % 7) * 650),
      brief({type: 'other', start: c.day(start), end: c.day(start + 6), products: ['hotel']}),
      stage === 'new' ? -(i % 12) - 1 : -(30 + i),
      ['Website', 'Email', 'Phone', 'Referral'][i % 4],
    );
    if (stage === 'new') continue;
    if (stage === 'lost') {
      c.ws.leads = moveLead(c.ws.leads, ctxOf(c), lead, 'lost');
      continue;
    }
    const trip = tripFrom(c, 'volume-' + i, lead);
    if (stage === 'qualified') {
      // A proposal still being prepared.
      quote(
        c,
        'volume-draft-' + i,
        trip,
        destination + ' · first draft',
        [L('l1', 'Hotel nights (double)', 6, '180')],
        {approve: false},
      );
      continue;
    }
    const q = quote(c, 'volume-' + i, trip, destination, [
      L('l1', 'Hotel nights (double)', 6, String(160 + i * 15)),
      L('l2', 'Transfers and activities', 1, '240'),
    ]);
    toProposalStage(c, lead, q);
    if (stage === 'proposal') continue;
    // The partner has to sell what the trip is.
    const partner = /cruise/i.test(destination)
      ? 'cruise'
      : /hotel|riad|weekend|city|rome|vienna/i.test(destination)
        ? 'hotels'
        : 'tours';
    const b = book(c, 'v' + i, q, sup(c, partner), {
      deposit: '300',
      depositDue: -8,
      balanceDue: start - 21,
      acceptedDays: -15,
    });
    pay(c, b, '300', -9, 'VOL-' + i);
    service(c, 'volume-hotel-' + i, trip, {
      kind: 'hotel',
      title: 'Hotel for ' + destination,
      dayOffset: 0,
      deadlineOffset: -18,
      bookingId: b,
      status: i % 2 ? 'confirmed' : 'reserved',
    });
    service(c, 'volume-transfer-' + i, trip, {
      kind: 'transfer',
      title: 'Airport transfers',
      dayOffset: 0,
      deadlineOffset: -7,
      bookingId: b,
    });
    items(c, 'volume-' + i, trip, [
      [0, 'Arrival and check-in', d('15:00', destination, 'Transfer')],
      [6, 'Return home', d('12:00', destination, 'Transfer')],
    ]);
    travelers(c, 'volume-' + i, trip, [
      [people[who][0], people[who][1], 'adult'],
      [names[who % 3], people[who][1], 'adult'],
    ]);
  }
  const work = ['Return the call', 'Send ideas and prices', 'Check passport validity'];
  cust.slice(0, 21).forEach((id, i) => {
    task(c, 'volume-' + i, id, null, `${work[i % 3]}: ${people[i].join(' ')}`, (i % 18) + 1);
    note(
      c,
      'volume-' + i,
      id,
      undefined,
      (['phone', 'email', 'note'] as const)[i % 3],
      'Talked through travel plans and preferred dates.',
      -(i % 14) - 1,
    );
  });
  // The agency's working agenda: appointments spread over the past fortnight and the next two months.
  const appointments = [
    '09:30 Call about dates and budget',
    '10:00 Office visit: review the proposal',
    '11:30 Video call: itinerary walkthrough',
    '12:00 Collect passport details',
    '16:00 Send the final documents',
    '17:30 Follow-up call after the quote',
    '13:00 Confirm the deposit with the customer',
  ];
  for (let i = 0; i < 48; i++) {
    const who = (i * 5) % cust.length;
    task(
      c,
      'agenda-' + i,
      cust[who],
      null,
      `${appointments[i % appointments.length]} · ${people[who].join(' ')}`,
      2 + ((i * 4) % 59),
      i % 6 === 0 ? 'high' : 'normal',
    );
  }
  const audience = campaignAudience(c.ws.travel, 'es').map((x) => x.id);
  [
    ['Summer cruises', 'Early booking on summer cruises'],
    ['Family theme parks', 'School holiday park packages'],
    ['Long-haul autumn', 'Japan, Australia and beyond'],
    ['Weekend breaks', 'Short breaks for the coming bank holidays'],
  ].forEach(([title, subject], i) => {
    c.ws.campaignDrafts = createCampaignDraft(c.ws.campaignDrafts, c.ws.travel, {
      id: c.id('campaign-' + i),
      title,
      subject,
      body: 'Hello, we have prepared a few ideas for your next trip. Reply and we will call you.',
      language: 'es',
      recipientIds: audience.slice(i, i + 6),
      createdAt: c.at(-(i * 7 + 2)),
    });
  });
}

/** Build the chosen stories on top of a base workspace (public catalog + empty collections). */
export function buildStories(
  base: StoryWorkspace,
  keys: readonly StoryKey[],
  referenceDate: string,
  seed: number,
): StoryWorkspace {
  const c = context(structuredClone(base), referenceDate, seed);
  const examples: Supplier[] = fictionalSuppliers.map((s) => ({
    id: sup(c, s.key),
    name: s.name,
    category: s.category,
    registration: s.agreement.until === null ? 'pending_verification' : 'registered',
    eligibility: true,
    score: s.score,
    kind: 'supplier',
    origin: 'example',
  }));
  c.ws.suppliers = [...c.ws.suppliers, ...examples];
  c.ws.commercialLinks = c.ws.commercialLinks ?? [];
  // Each partner's agreement goes through the same commands as one typed in the supplier profile.
  for (const s of fictionalSuppliers) {
    const a = s.agreement,
      rateId = 'local-' + c.id('agreement-' + s.key);
    let next: Workspace = addLocalAgreement(c.ws, sup(c, s.key), {
      id: rateId,
      brand: '',
      product: a.product,
      gross: a.gross,
      base: 'Total booking value before taxes',
      paymentTerms: a.terms,
      checkedAt: c.day(-30),
      reference: a.ref,
      context: a.until === null ? 'Rate card, not signed' : 'Signed agency agreement, Spain',
      status: a.until === null ? 'estimated' : 'confirmed',
    });
    if (a.until !== null)
      next = setRateScope(next, sup(c, s.key), rateId, {
        market: 'ES',
        brand: '',
        product: a.product,
        bookFrom: c.day(-365),
        bookUntil: c.day(a.until),
        travelFrom: c.day(-365),
        travelUntil: c.day(a.until + 365),
        priority: 'standard',
        share: a.share,
        base: 'total',
      });
    const [description, products, destinations, specialties] = partnerProfiles[s.key];
    c.ws.suppliers = next.suppliers.map((x) =>
      x.id === sup(c, s.key) && x.details
        ? {
            ...x,
            details: {
              ...x.details,
              priority: s.score !== null && s.score >= 82 ? 'P0' : 'P1',
              research: {
                description,
                products,
                specialties,
                destinations,
                markets: ['ES', 'PT'],
                directoryMarkets: ['ES'],
                website: '',
                agentPortal: '',
                registrationUrl: '',
                requirements: ['Agency licence', 'Signed distribution agreement'],
                eligibilityNotes: '',
                benefits: ['Dedicated account manager', 'Group rates on request'],
                training: ['Quarterly product webinar'],
                advantages: ['Fast quoting', 'Clear commission statements'],
                disadvantages: ['Deposit required in peak season'],
                checkedAt: c.day(-30),
                confidence: 'high',
                sources: [],
              },
            },
          }
        : x,
    );
  }
  c.ws.rules = [
    {
      id: c.id('rule-balance'),
      name: 'Balance due before departure',
      days: 45,
      minCents: 10000,
      enabled: true,
    },
    {
      id: c.id('rule-final'),
      name: 'Final balance, two weeks out',
      days: 14,
      minCents: 100,
      enabled: false,
    },
  ];
  for (const key of keys) stories[key](c);
  if (keys.length === storyKeys.length) {
    volume(c);
    // The complete agency has a commission and a score on every directory supplier, marked as estimates.
    c.ws.suppliers = fillPlanningAssumptions(c.ws, c.day(0)).workspace.suppliers;
  }
  return c.ws;
}
