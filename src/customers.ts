import {addCustomer, type Travel, type Customer} from './travel.ts';
import type {Proposal} from './documents.ts';
import type {Lead} from './sales.ts';

export type CustomerProfile = {
  tags?: string[];
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  language: string;
  newsletterConsent: boolean;
  status: 'active' | 'archived';
  notes: string;
  preferences: string;
  origin: string;
};
/** state absent = recorded (older entries). There is never a delivered state: nothing is sent from here. */
export type Communication = {
  id: string;
  customerId: string;
  channel: 'email' | 'whatsapp' | 'phone' | 'note';
  summary: string;
  at: string;
  tripId?: string;
  subject?: string;
  requestedBy?: string;
  state?: 'prepared' | 'opened' | 'recorded';
  recipient?: string;
  openedAt?: string;
  recordedAt?: string;
};
const clean = (v: string, max: number) => {
  if (typeof v !== 'string' || v.trim().length > max) throw Error('Invalid profile field.');
  return v.trim();
};
export function profileOf(c: Customer): CustomerProfile {
  return (
    c.profile ?? {
      firstName: c.name,
      lastName: '',
      email: '',
      phone: '',
      country: '',
      language: 'es',
      newsletterConsent: false,
      status: 'active',
      notes: '',
      preferences: '',
      origin: '',
    }
  );
}
export function saveCustomer(
  t: Travel,
  id: string,
  input: CustomerProfile,
  allowSharedContact = false,
): Travel {
  const firstName = clean(input.firstName, 100),
    lastName = clean(input.lastName, 100),
    email = clean(input.email, 180),
    phone = clean(input.phone, 45),
    country = clean(input.country, 2).toUpperCase(),
    language = clean(input.language, 5);
  if (!firstName || firstName.length + lastName.length + 1 > 180)
    throw Error('Enter a customer name (max 180 characters).');
  if (email && !/^[^\s@,;:?/#]+@[^\s@,;:?/#]+\.[^\s@,;:?/#]+$/.test(email))
    throw Error('Enter a valid email address.');
  if (phone && !/^\+[1-9]\d{6,14}$/.test(phone))
    throw Error('Use an international phone number, e.g. +12025550100, without spaces.');
  if (country && !/^[A-Z]{2}$/.test(country)) throw Error('Use a two-letter country code.');
  if (
    !/^[a-z]{2}(?:-[A-Z]{2})?$/.test(language) ||
    !['active', 'archived'].includes(input.status) ||
    typeof input.newsletterConsent !== 'boolean'
  )
    throw Error('Invalid customer preferences.');
  const tags = [...new Set((input.tags ?? []).map((t) => clean(t, 50)).filter(Boolean))];
  if (tags.length > 15) throw Error('Use up to 15 customer tags.');
  const duplicates = matchingContacts(t, id, email, phone);
  if (duplicates.length && !allowSharedContact)
    throw Error(
      'Possible duplicate contact: ' +
        duplicates.map((c) => c.name).join(', ') +
        '. Review the existing record or explicitly allow a shared contact.',
    );
  const profile: CustomerProfile = {
    tags,
    firstName,
    lastName,
    email,
    phone,
    country,
    language,
    newsletterConsent: input.newsletterConsent,
    status: input.status,
    notes: clean(input.notes, 5000),
    preferences: clean(input.preferences, 2000),
    origin: clean(input.origin, 100),
  };
  const name = [firstName, lastName].filter(Boolean).join(' ');
  const existing = t.customers.some((c) => c.id === id);
  const next = existing ? t : addCustomer(t, id, name);
  return {...next, customers: next.customers.map((c) => (c.id === id ? {...c, name, profile} : c))};
}
export function contactLinks(c: Customer) {
  const p = profileOf(c);
  return {
    email: p.email ? 'mailto:' + encodeURIComponent(p.email).replace(/%40/g, '@') : null,
    phone: p.phone ? 'tel:' + p.phone : null,
    whatsapp: p.phone ? 'https://wa.me/' + p.phone.slice(1) : null,
  };
}
export function addCommunication(
  rows: Communication[],
  t: Travel,
  input: Communication,
): Communication[] {
  if (
    !t.customers.some((c) => c.id === input.customerId) ||
    !input.id ||
    rows.some((r) => r.id === input.id) ||
    !['email', 'whatsapp', 'phone', 'note'].includes(input.channel) ||
    !Number.isFinite(Date.parse(input.at))
  )
    throw Error('Invalid communication.');
  const summary = clean(input.summary, 2000);
  if (!summary) throw Error('Enter a communication summary.');
  return [...rows, {...input, summary}];
}
export function customerOverview(
  t: Travel,
  customerId: string,
  proposals: Proposal[],
  leads: Lead[],
  communications: Communication[],
) {
  const customer = t.customers.find((c) => c.id === customerId);
  if (!customer) throw Error('Customer not found.');
  const trips = t.trips.filter((x) => x.customerId === customerId),
    ids = new Set(trips.map((x) => x.id));
  return {
    customer,
    trips,
    proposals: proposals.filter((p) => ids.has(p.tripId)),
    bookings: t.bookings.filter((b) => ids.has(b.tripId)),
    items: t.items.filter((i) => ids.has(i.tripId)),
    leads: leads.filter((l) => l.customerId === customerId),
    communications: communications
      .filter((c) => c.customerId === customerId)
      .sort((a, b) => b.at.localeCompare(a.at)),
  };
}

export function matchingContacts(t: Travel, id: string, email: string, phone: string) {
  const e = email.trim().toLowerCase(),
    p = phone.trim();
  return t.customers.filter(
    (c) =>
      c.id !== id &&
      ((!!e && profileOf(c).email.toLowerCase() === e) || (!!p && profileOf(c).phone === p)),
  );
}
