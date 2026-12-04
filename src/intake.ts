// TASS-01/02 · The customer request form, kept local: no server, nothing is sent.
// A request becomes an inquiry with source "Customer form". Its contact is matched against existing
// customers by normalized email or phone; a match is only ever proposed, never merged on its own.
// The form carries its own submission id, so submitting the same request twice returns the first inquiry.
import {profileOf, saveCustomer} from './customers.ts';
import type {Proposal} from './documents.ts';
import {createLead, seedLeads, type InquiryBrief, type Lead} from './sales.ts';
import type {Customer, Travel} from './travel.ts';

export const INTAKE_SOURCE = 'Customer form';

export type IntakeContact = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  language: string;
};
/** What to do with the contact: link one of the proposed customers, or create a new one explicitly. */
export type IntakeCustomerChoice = {kind: 'existing'; customerId: string} | {kind: 'new'};
export type IntakeInput = {
  submissionId: string;
  newCustomerId: string;
  contact: IntakeContact;
  consent: boolean;
  newsletter: boolean;
  destination: string;
  budget: string;
  brief: InquiryBrief;
  choice?: IntakeCustomerChoice;
};
export type ContactMatch = {customer: Customer; by: ('email' | 'phone')[]};
export type IntakeWorkspace = {leads?: Lead[]; proposals?: Proposal[]};
export type IntakeResult<T> =
  | {status: 'needs-choice'; matches: ContactMatch[]}
  | {status: 'already-saved'; leadId: string; workspace: T}
  | {status: 'saved'; leadId: string; customerId: string; workspace: T};

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
/** "+34 600-000 101", "0034 600000101" and "+34600000101" are the same number. Empty stays empty. */
export function normalizePhone(phone: string): string {
  const compact = phone.trim().replace(/[\s().-]/g, '');
  if (!compact) return '';
  const intl = compact.startsWith('00') ? '+' + compact.slice(2) : compact;
  if (!/^\+[1-9]\d{6,14}$/.test(intl))
    throw Error('Use an international phone number starting with + and the country code.');
  return intl;
}
const storedPhone = (phone: string) => {
  try {
    return normalizePhone(phone);
  } catch {
    return phone.trim();
  }
};

/** Exact matches on normalized email or phone, with what matched. Archived customers are included: they still exist. */
export function contactMatches(travel: Travel, email: string, phone: string): ContactMatch[] {
  const e = normalizeEmail(email),
    p = phone.trim() ? normalizePhone(phone) : '';
  return travel.customers.flatMap((customer) => {
    const profile = profileOf(customer),
      by: ContactMatch['by'] = [];
    if (e && normalizeEmail(profile.email) === e) by.push('email');
    if (p && profile.phone && storedPhone(profile.phone) === p) by.push('phone');
    return by.length ? [{customer, by}] : [];
  });
}

export function submitIntake<T extends IntakeWorkspace>(
  ws: T,
  travel: Travel,
  input: IntakeInput,
  now: Date = new Date(),
): IntakeResult<T & {travel: Travel; leads: Lead[]}> {
  const rows = ws.leads ?? seedLeads(travel);
  // A retry of the same submission (double click, reload, second tab) is answered with the first inquiry.
  if (rows.some((l) => l.id === input.submissionId))
    return {
      status: 'already-saved',
      leadId: input.submissionId,
      workspace: {...ws, travel, leads: rows},
    };
  if (!input.consent)
    throw Error('The customer must agree that the agency stores this request to prepare a quote.');
  const email = normalizeEmail(input.contact.email),
    phone = normalizePhone(input.contact.phone);
  if (!email && !phone) throw Error('Give an email address or a phone number so we can reply.');
  const matches = contactMatches(travel, email, phone);
  const choice = input.choice;
  if (!choice && matches.length) return {status: 'needs-choice', matches};
  let next = travel,
    customerId: string;
  if (choice?.kind === 'existing') {
    // Only a customer proposed for this contact can be linked here; nothing on their record changes.
    if (!matches.some((m) => m.customer.id === choice.customerId))
      throw Error('That customer no longer matches this email or phone. Review the matches again.');
    customerId = choice.customerId;
  } else {
    customerId = input.newCustomerId;
    if (travel.customers.some((c) => c.id === customerId)) throw Error('Invalid new customer.');
    next = saveCustomer(
      travel,
      customerId,
      {
        firstName: input.contact.firstName,
        lastName: input.contact.lastName,
        email,
        phone,
        country: '',
        language: input.contact.language || 'es',
        newsletterConsent: input.newsletter,
        status: 'active',
        notes: '',
        preferences: '',
        origin: INTAKE_SOURCE,
        tags: [],
      },
      // A new customer that shares a mailbox or phone is only created after the matches were shown.
      choice?.kind === 'new',
    );
  }
  const leads = createLead(
    rows,
    {travel: next, proposals: ws.proposals ?? []},
    {
      id: input.submissionId,
      customerId,
      destination: input.destination,
      budget: input.budget,
      brief: input.brief,
      receivedAt: now.toISOString(),
      source: INTAKE_SOURCE,
    },
  );
  return {
    status: 'saved',
    leadId: input.submissionId,
    customerId,
    workspace: {...ws, travel: next, leads},
  };
}
