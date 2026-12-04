// Operational services (hotel nights, cruise cabins, tickets…) tracked apart from the commercial
// quote and the booking balance. Nothing here contacts a supplier: statuses, references and
// cancellations are local records. A cancellation never simulates a refund.
import type {Traveler} from './reservations.ts';
import type {Travel} from './travel.ts';
export const serviceKinds = [
  'flight',
  'hotel',
  'cruise',
  'park-ticket',
  'transfer',
  'insurance',
  'activity',
  'other',
] as const;
export type ServiceKind = (typeof serviceKinds)[number];
export type ServiceStatus = 'planned' | 'reserved' | 'confirmed' | 'issued' | 'cancelled';
/** source: the trip attachment reviewed (id and SHA-256 of its bytes), when the review started from one. */
export type ConfirmationEvidence = {
  reviewedAt: string;
  reference: string;
  lines: {line: number; excerpt: string}[];
  source?: {documentId: string; fingerprint: string};
};
/** Explicit details, for now only for hotel and cruise services. */
export type ServiceDetails =
  | {kind: 'hotel'; checkIn: string; checkOut: string; room: string; board: string}
  | {kind: 'cruise'; ship: string; cabin: string; embark: string; disembark: string};
/** One recorded change. Evidence that stopped being current is kept here as history. */
export type ServiceChange = {
  at: string;
  from: ServiceStatus;
  to: ServiceStatus;
  reason: string;
  previousReference: string;
  previousBookingId: string | null;
  supersededEvidence?: ConfirmationEvidence;
};
export type Service = {
  confirmationEvidence?: ConfirmationEvidence;
  id: string;
  tripId: string;
  kind: ServiceKind;
  title: string;
  date: string;
  deadline: string;
  bookingId: string | null;
  status: ServiceStatus;
  reference: string;
  notes: string;
  travelerIds?: string[];
  details?: ServiceDetails;
  history?: ServiceChange[];
  cancellationReason?: string;
};
export type ServiceUpdate = {
  bookingId: string | null;
  reference: string;
  status: ServiceStatus;
  reason?: string;
  at?: string;
};
const transitions: Record<ServiceStatus, ServiceStatus[]> = {
  planned: ['reserved', 'cancelled'],
  reserved: ['confirmed', 'cancelled'],
  confirmed: ['issued', 'cancelled'],
  issued: ['cancelled'],
  cancelled: [],
};
const date = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const clean = (v: string, max: number, req = false) => {
  const s = v.trim();
  if (s.length > max || (req && !s)) throw Error('Missing or invalid service field.');
  return s;
};

function checkDetails(
  kind: ServiceKind,
  details: ServiceDetails | undefined,
  trip: {start: string; end: string},
): ServiceDetails | undefined {
  if (!details) return undefined;
  if (details.kind !== kind) throw Error('Service details do not match the service type.');
  const inTrip = (a: string, b: string) => date(a) && date(b) && a >= trip.start && b <= trip.end;
  if (details.kind === 'hotel') {
    if (!inTrip(details.checkIn, details.checkOut) || details.checkOut <= details.checkIn)
      throw Error('Hotel check-out must follow check-in within the trip dates.');
    return {
      kind: 'hotel',
      checkIn: details.checkIn,
      checkOut: details.checkOut,
      room: clean(details.room, 120),
      board: clean(details.board, 60),
    };
  }
  if (!inTrip(details.embark, details.disembark) || details.disembark <= details.embark)
    throw Error('Cruise disembarkation must follow embarkation within the trip dates.');
  return {
    kind: 'cruise',
    ship: clean(details.ship, 120, true),
    cabin: clean(details.cabin, 60),
    embark: details.embark,
    disembark: details.disembark,
  };
}

function checkTravelers(
  ids: string[] | undefined,
  tripId: string,
  travelers: Traveler[] | undefined,
) {
  if (!ids?.length) return undefined;
  const unique = [...new Set(ids)];
  if (unique.some((id) => !(travelers ?? []).some((t) => t.id === id && t.tripId === tripId)))
    throw Error('Travelers must belong to this trip.');
  return unique;
}

export function createService(
  rows: Service[],
  travel: Travel,
  input: Omit<Service, 'status' | 'history' | 'cancellationReason' | 'confirmationEvidence'>,
  ctx: {travelers?: Traveler[]} = {},
): Service[] {
  const trip = travel.trips.find((t) => t.id === input.tripId);
  if (
    !trip ||
    !input.id ||
    rows.some((r) => r.id === input.id) ||
    !serviceKinds.includes(input.kind) ||
    !date(input.date) ||
    input.date < trip.start ||
    input.date > trip.end ||
    !date(input.deadline) ||
    input.deadline > input.date
  )
    throw Error('Invalid service dates or trip.');
  if (
    input.bookingId &&
    !travel.bookings.some((b) => b.id === input.bookingId && b.tripId === trip.id)
  )
    throw Error('Booking must belong to this trip.');
  const details = checkDetails(input.kind, input.details, trip),
    travelerIds = checkTravelers(input.travelerIds, trip.id, ctx.travelers);
  const {details: _d, travelerIds: _t, ...base} = input;
  return [
    ...rows,
    {
      ...base,
      title: clean(input.title, 180, true),
      reference: clean(input.reference, 100),
      notes: clean(input.notes, 2000),
      status: 'planned',
      ...(details ? {details} : {}),
      ...(travelerIds ? {travelerIds} : {}),
    },
  ];
}
export function serviceNext(status: ServiceStatus) {
  return [...transitions[status]];
}

/**
 * Change status, booking or reference. Cancelling needs a reason. When the booking or reference
 * changes, the reviewed confirmation evidence no longer describes this service: it moves to the
 * history and the service needs a new review. The same rule applies to manual edits and to
 * Document Intelligence (which calls this function before attaching new evidence).
 */
export function updateService(
  rows: Service[],
  travel: Travel,
  id: string,
  input: ServiceUpdate,
): Service[] {
  const s = rows.find((r) => r.id === id);
  if (!s || !(input.status === s.status || transitions[s.status].includes(input.status)))
    throw Error('Invalid service transition.');
  const reference = clean(input.reference, 100),
    reason = clean(input.reason ?? '', 500);
  if (
    input.bookingId &&
    !travel.bookings.some((b) => b.id === input.bookingId && b.tripId === s.tripId)
  )
    throw Error('Booking must belong to this trip.');
  if (['reserved', 'confirmed', 'issued'].includes(input.status) && !input.bookingId)
    throw Error('Link a recorded booking first.');
  if (['confirmed', 'issued'].includes(input.status) && !reference)
    throw Error('Confirmation reference required.');
  const cancelling = input.status === 'cancelled' && s.status !== 'cancelled';
  if (cancelling && !reason) throw Error('Record why the service is cancelled.');
  const at = input.at ?? new Date().toISOString();
  if (!Number.isFinite(Date.parse(at))) throw Error('Invalid change time.');
  const relinked = input.bookingId !== s.bookingId || reference !== s.reference;
  if (!relinked && input.status === s.status) return rows;
  const stale = relinked && s.confirmationEvidence ? s.confirmationEvidence : undefined;
  const change: ServiceChange = {
    at,
    from: s.status,
    to: input.status,
    reason,
    previousReference: s.reference,
    previousBookingId: s.bookingId,
    ...(stale ? {supersededEvidence: stale} : {}),
  };
  return rows.map((r) => {
    if (r.id !== id) return r;
    const {confirmationEvidence: _, ...rest} = r;
    return {
      ...(stale ? rest : r),
      bookingId: input.bookingId,
      reference,
      status: input.status,
      history: [...(r.history ?? []), change],
      ...(cancelling ? {cancellationReason: reason} : {}),
    };
  });
}

/** Confirmed or issued services whose reviewed evidence was superseded and not reviewed again. */
export const needsReview = (s: Service) =>
  (s.status === 'confirmed' || s.status === 'issued') &&
  !s.confirmationEvidence &&
  !!s.history?.some((h) => h.supersededEvidence);
