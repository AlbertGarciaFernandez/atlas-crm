import {parseEurCents} from './money.ts';
import type {CustomerProfile} from './customers.ts';
export type Customer = {id: string; name: string; profile?: CustomerProfile};
export type Trip = {
  id: string;
  customerId: string;
  destination: string;
  start: string;
  end: string;
};
export type BookingSchedule = {
  balanceInstallments?: {due: string; amount: number}[];
  depositCents: number;
  depositDue: string;
  balanceDue: string;
};
export type PaymentEntry = {amount: number; recordedAt: string; reference?: string};
/** A refund adjustment: a movement that points at the original receipt. Collected payments are never deleted. */
export type RefundEntry = {
  amount: number;
  recordedAt: string;
  reference: string;
  originalReference: string;
  reason: string;
};
/** An earlier payment plan kept when the plan is adjusted. */
export type ScheduleChange = {at: string; reason: string; previous: BookingSchedule};
export type Booking = {
  payments?: PaymentEntry[];
  refunds?: RefundEntry[];
  scheduleHistory?: ScheduleChange[];
  proposalId?: string;
  acceptanceId?: string;
  supplierId?: string;
  supplierName?: string;
  reference?: string;
  schedule?: BookingSchedule;
  acceptedAt?: string;
  id: string;
  tripId: string;
  title: string;
  total: number;
  paid: number;
};
/** notes: text for travelers · internalNote: agency only, never exported or shown in traveler previews. */
export type ItemDetails = {
  time: string;
  location: string;
  transport: string;
  notes: string;
  internalNote?: string;
};
/** serviceId: optional operational service of the same trip · suggested: an idea, not planned yet. */
export type Item = {
  details?: ItemDetails;
  id: string;
  tripId: string;
  date: string;
  title: string;
  serviceId?: string;
  suggested?: boolean;
};
export type ItemLink = {
  serviceId?: string | null;
  suggested?: boolean;
  services?: {id: string; tripId: string; status: string}[];
};
export type ItemStatus = 'suggested' | 'planned' | 'confirmed' | 'cancelled';
/** Stable itinerary order: date, then local time (untimed last); ties keep the order they were added in. */
export const compareItems = (a: Item, b: Item) =>
  a.date.localeCompare(b.date) ||
  (a.details?.time || '99:99').localeCompare(b.details?.time || '99:99');
/** Confirmed only when the linked service is confirmed or issued; a suggestion is never shown as confirmed. */
export function itemStatus(item: Item, services: {id: string; status: string}[] = []): ItemStatus {
  const s = item.serviceId ? services.find((x) => x.id === item.serviceId) : undefined;
  if (s?.status === 'cancelled') return 'cancelled';
  if (s && (s.status === 'confirmed' || s.status === 'issued')) return 'confirmed';
  return item.suggested ? 'suggested' : 'planned';
}
function linkFields(tripId: string, link?: ItemLink): Pick<Item, 'serviceId' | 'suggested'> {
  if (!link) return {};
  if (
    link.serviceId &&
    !(link.services ?? []).some((s) => s.id === link.serviceId && s.tripId === tripId)
  )
    throw Error('The linked service must belong to this trip.');
  return {
    ...(link.serviceId ? {serviceId: link.serviceId} : {}),
    ...(link.suggested ? {suggested: true} : {}),
  };
}
export type Travel = {customers: Customer[]; trips: Trip[]; bookings: Booking[]; items: Item[]};
export function seedTravel(): Travel {
  return {
    customers: [{id: 'c1', name: 'Morgan Family (demo)'}],
    trips: [
      {id: 't1', customerId: 'c1', destination: 'Orlando', start: '2027-04-03', end: '2027-04-12'},
    ],
    bookings: [
      {id: 'b1', tripId: 't1', title: 'Example hotel package', total: 240000, paid: 60000},
    ],
    items: [{id: 'i1', tripId: 't1', date: '2027-04-04', title: 'Disney park day (planned)'}],
  };
}
function required(s: string) {
  if (typeof s !== 'string' || !s.trim() || s.trim().length > 180)
    throw Error('Required text (max 180 characters).');
  return s.trim();
}
function date(s: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
    !Number.isFinite(Date.parse(s)) ||
    new Date(s).toISOString().slice(0, 10) !== s
  )
    throw Error('Invalid date.');
  return s;
}
function unique(t: Travel, id: string) {
  required(id);
  if ([...t.customers, ...t.trips, ...t.bookings, ...t.items].some((x) => x.id === id))
    throw Error('Duplicate ID.');
}
const cents = (s: string) => parseEurCents(s);
function findTrip(t: Travel, id: string) {
  const trip = t.trips.find((x) => x.id === id);
  if (!trip) throw Error('Trip not found.');
  return trip;
}
export function addCustomer(t: Travel, id: string, name: string): Travel {
  unique(t, id);
  return {...t, customers: [...t.customers, {id, name: required(name)}]};
}
export function addTrip(
  t: Travel,
  id: string,
  customerId: string,
  destination: string,
  start: string,
  end: string,
): Travel {
  unique(t, id);
  if (!t.customers.some((c) => c.id === customerId)) throw Error('Customer not found.');
  date(start);
  date(end);
  if (end < start) throw Error('End precedes start.');
  return {
    ...t,
    trips: [...t.trips, {id, customerId, destination: required(destination), start, end}],
  };
}
export function addBooking(
  t: Travel,
  id: string,
  tripId: string,
  title: string,
  total: string,
  paid: string,
): Travel {
  unique(t, id);
  findTrip(t, tripId);
  const a = parseEurCents(total, {positive: true}),
    b = cents(paid);
  if (b > a) throw Error('Paid amount exceeds total.');
  return {...t, bookings: [...t.bookings, {id, tripId, title: required(title), total: a, paid: b}]};
}
/** Record a customer payment. A receipt reference is required: repeating the same receipt for the same
 *  booking and amount is a no-op; reusing it for anything else is rejected. References are trimmed, case kept. */
export function recordPayment(
  t: Travel,
  id: string,
  value: string,
  recordedAt: string,
  reference: string,
): Travel {
  const b = t.bookings.find((x) => x.id === id);
  if (!b) throw Error('Booking not found.');
  const p = cents(value),
    ref = typeof reference === 'string' ? reference.trim() : '';
  if (!ref || ref.length > 100) throw Error('Enter a receipt reference (up to 100 characters).');
  if (ref) {
    if (t.bookings.some((x) => (x.refunds ?? []).some((r) => r.reference === ref)))
      throw Error('Receipt reference already used for a refund.');
    const old = t.bookings
      .flatMap((x) => (x.payments ?? []).map((r) => ({booking: x.id, ...r})))
      .find((r) => r.reference === ref);
    if (old) {
      if (old.booking === id && old.amount === p) return t;
      throw Error('Receipt reference already used for a different payment.');
    }
  }
  if (!Number.isFinite(Date.parse(recordedAt))) throw Error('Invalid payment date.');
  if (!p || p > b.total - b.paid)
    throw Error('Payment must be positive and within outstanding balance.');
  return {
    ...t,
    bookings: t.bookings.map((x) =>
      x.id === id
        ? {
            ...x,
            paid: x.paid + p,
            payments: [
              ...(x.payments ?? []),
              {amount: p, recordedAt, ...(ref ? {reference: ref} : {})},
            ],
          }
        : x,
    ),
  };
}
/** Record a refund against one original receipt of the same booking. Same refund reference, original and
 *  amount is a no-op; any other reuse is rejected. Net paid goes down; the original payment stays in history. */
export function recordRefund(
  t: Travel,
  id: string,
  input: {
    amount: string;
    reference: string;
    originalReference: string;
    reason: string;
    recordedAt: string;
  },
): Travel {
  const b = t.bookings.find((x) => x.id === id);
  if (!b) throw Error('Booking not found.');
  const amount = parseEurCents(input.amount, {positive: true}),
    reference = input.reference.trim(),
    originalReference = input.originalReference.trim(),
    reason = input.reason.trim();
  if (!reference || reference.length > 100)
    throw Error('Enter a refund reference (up to 100 characters).');
  if (!reason || reason.length > 500) throw Error('Record why the refund is made.');
  const previous = t.bookings
    .flatMap((x) => (x.refunds ?? []).map((r) => ({booking: x.id, ...r})))
    .find((r) => r.reference === reference);
  if (previous) {
    if (
      previous.booking === id &&
      previous.originalReference === originalReference &&
      previous.amount === amount
    )
      return t;
    throw Error('Refund reference already used for a different refund.');
  }
  if (t.bookings.some((x) => (x.payments ?? []).some((p) => p.reference === reference)))
    throw Error('Refund reference already used for a payment.');
  const original = (b.payments ?? []).find((p) => p.reference === originalReference);
  if (!original) throw Error('Choose a recorded receipt of this booking to refund.');
  const refunded = (b.refunds ?? [])
    .filter((r) => r.originalReference === originalReference)
    .reduce((n, r) => n + r.amount, 0);
  if (refunded + amount > original.amount)
    throw Error('Refund exceeds what remains of the original payment.');
  if (amount > b.paid) throw Error('Refund exceeds the net paid balance.');
  if (!Number.isFinite(Date.parse(input.recordedAt))) throw Error('Invalid refund date.');
  return {
    ...t,
    bookings: t.bookings.map((x) =>
      x.id === id
        ? {
            ...x,
            paid: x.paid - amount,
            refunds: [
              ...(x.refunds ?? []),
              {amount, recordedAt: input.recordedAt, reference, originalReference, reason},
            ],
          }
        : x,
    ),
  };
}
export function addItem(
  t: Travel,
  id: string,
  tripId: string,
  day: string,
  title: string,
  details?: ItemDetails,
  link?: ItemLink,
): Travel {
  unique(t, id);
  const trip = findTrip(t, tripId);
  date(day);
  if (day < trip.start || day > trip.end) throw Error('Activity falls outside the trip.');
  return {
    ...t,
    items: [
      ...t.items,
      {
        id,
        tripId,
        date: day,
        title: required(title),
        ...(details ? {details: validateItemDetails(details)} : {}),
        ...linkFields(tripId, link),
      },
    ],
  };
}
export function travelerView(t: Travel, tripId: string) {
  const trip = findTrip(t, tripId);
  const bookings = t.bookings.filter((b) => b.tripId === tripId);
  return {
    destination: trip.destination,
    start: trip.start,
    end: trip.end,
    bookings: bookings.map(({title, total, paid}) => ({title, total, paid})),
    items: t.items
      .filter((i) => i.tripId === tripId)
      .sort(compareItems)
      .map(({date, title}) => ({date, title})),
    outstanding: bookings.reduce((n, b) => n + b.total - b.paid, 0),
  };
}
export function paymentReminders(t: Travel, today: string, days: number) {
  date(today);
  if (!Number.isInteger(days) || days < 0 || days > 365) throw Error('Invalid reminder window.');
  const limit = new Date(Date.parse(today) + days * 86400000).toISOString().slice(0, 10);
  return t.trips
    .filter((x) => x.start >= today && x.start <= limit)
    .map((x) => ({
      tripId: x.id,
      destination: x.destination,
      start: x.start,
      outstanding: travelerView(t, x.id).outstanding,
    }))
    .filter((x) => x.outstanding > 0);
}

/** Synthetic showcase; the small unit-test fixture remains unchanged. */
export function seedShowcaseTravel(): Travel {
  let t = seedTravel();
  t = addCustomer(t, 'c2', 'Sato Family (demo)');
  t = addTrip(t, 't2', 'c2', 'Japan · Tokyo & Kyoto', '2027-05-10', '2027-05-23');
  t = addBooking(t, 'b2', 't2', 'Example hotel and rail package', '4800', '1200');
  t = addItem(t, 'i2', 't2', '2027-05-11', 'Tokyo neighborhood discovery (planned)');
  t = addItem(t, 'i3', 't2', '2027-05-16', 'Train to Kyoto (planned)');
  t = addItem(t, 'i4', 't2', '2027-05-18', 'Kyoto cultural visit (planned)');
  t = addCustomer(t, 'c3', 'Rivera Couple (demo)');
  t = addTrip(t, 't3', 'c3', 'Western Mediterranean cruise', '2027-06-05', '2027-06-12');
  t = addBooking(t, 'b3', 't3', 'Example balcony cabin', '3200', '800');
  t = addItem(t, 'i5', 't3', '2027-06-05', 'Barcelona embarkation (planned)');
  t = addItem(t, 'i6', 't3', '2027-06-08', 'Port excursion (planned)');
  t = addCustomer(t, 'c4', 'Taylor Family (demo)');
  t = addTrip(t, 't4', 'c4', 'Disneyland Paris', '2027-02-15', '2027-02-19');
  t = addBooking(t, 'b4', 't4', 'Example hotel and park package', '1850', '1850');
  t = addItem(t, 'i7', 't4', '2027-02-16', 'Disneyland Park (planned)');
  t = addItem(t, 'i8', 't4', '2027-02-17', 'Second park day (planned)');
  const demoProfiles: Record<
    string,
    {firstName: string; lastName: string; preferences: string; language: string}
  > = {
    c1: {
      firstName: 'Morgan',
      lastName: 'Family (demo)',
      preferences: 'Family parks and hotel package; flexible activities.',
      language: 'en',
    },
    c2: {
      firstName: 'Sato',
      lastName: 'Family (demo)',
      preferences: 'Rail travel, neighborhood walks and cultural visits.',
      language: 'en',
    },
    c3: {
      firstName: 'Rivera',
      lastName: 'Couple (demo)',
      preferences: 'Mediterranean cruise, balcony cabin and flexible excursions.',
      language: 'es',
    },
    c4: {
      firstName: 'Taylor',
      lastName: 'Family (demo)',
      preferences: 'Disneyland Paris, two park days and family hotel.',
      language: 'en',
    },
  };
  return {
    ...t,
    customers: t.customers.map((c) => ({
      ...c,
      profile: {
        ...demoProfiles[c.id],
        email: demoProfiles[c.id].firstName.toLowerCase() + '@example.invalid',
        phone: '',
        country: 'ES',
        newsletterConsent: false,
        status: 'active',
        notes: 'Fictional showcase record only.',
        origin: 'Demo inquiry',
      },
    })),
  };
}

/** Edit only an item belonging to the selected trip. All dates remain validated. */
export function editItem(
  t: Travel,
  tripId: string,
  itemId: string,
  day: string,
  title: string,
  details?: ItemDetails,
  link?: ItemLink,
): Travel {
  const trip = findTrip(t, tripId);
  if (!t.items.some((i) => i.id === itemId && i.tripId === tripId))
    throw Error('Activity not found in selected trip.');
  date(day);
  if (day < trip.start || day > trip.end) throw Error('Activity falls outside the trip.');
  const linked = link ? linkFields(tripId, link) : undefined;
  return {
    ...t,
    items: t.items.map((i) => {
      if (i.id !== itemId) return i;
      // With a link argument the link is replaced (cleared when empty); without one it is kept.
      const {serviceId: _s, suggested: _g, ...base} = i;
      return {
        ...(linked ? base : i),
        date: day,
        title: required(title),
        ...(details ? {details: validateItemDetails(details)} : {}),
        ...(linked ?? {}),
      };
    }),
  };
}
export function removeItem(t: Travel, tripId: string, itemId: string): Travel {
  findTrip(t, tripId);
  if (!t.items.some((i) => i.id === itemId && i.tripId === tripId))
    throw Error('Activity not found in selected trip.');
  return {...t, items: t.items.filter((i) => i.id !== itemId)};
}
export function itineraryDays(t: Travel, tripId: string) {
  const trip = findTrip(t, tripId);
  const groups = new Map<string, Item[]>();
  for (const item of t.items.filter((i) => i.tripId === tripId).sort(compareItems)) {
    const rows = groups.get(item.date) ?? [];
    rows.push(item);
    groups.set(item.date, rows);
  }
  return [...groups].map(([day, items]) => ({
    date: day,
    dayNumber: Math.floor((Date.parse(day) - Date.parse(trip.start)) / 86400000) + 1,
    items,
  }));
}

export function validateItemDetails(d: ItemDetails): ItemDetails {
  if (d.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time))
    throw Error('Use a valid local activity time.');
  const location = d.location.trim(),
    transport = d.transport.trim(),
    notes = d.notes.trim(),
    internalNote = (d.internalNote ?? '').trim();
  if (
    location.length > 250 ||
    transport.length > 250 ||
    notes.length > 1000 ||
    internalNote.length > 1000
  )
    throw Error('Activity details exceed length limits.');
  return {time: d.time, location, transport, notes, ...(internalNote ? {internalNote} : {})};
}
