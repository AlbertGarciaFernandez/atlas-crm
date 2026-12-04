// ADR-03: one simulated local acceptance and one booking per chosen option. A lead is won only
// when that acceptance and booking reference exactly the revision it answers. Nothing here sends,
// books or charges anything outside this browser.
import type {Proposal} from '../documents.ts';
import type {Workspace} from '../demo-model.ts';
import {parseEurCents} from '../money.ts';
import {convertProposal} from '../reservations.ts';
import {isArchived, moveLead, seedLeads, type Lead} from '../sales.ts';
import type {Booking, Travel} from '../travel.ts';

export const acceptanceSources = [
  'email',
  'phone',
  'in-person',
  'signed-document',
  'other',
] as const;
export type AcceptanceSource = (typeof acceptanceSources)[number];
/** Local record that a customer accepted one quote revision. Always simulated in this demo. */
export type Acceptance = {
  id: string;
  proposalId: string;
  tripId: string;
  offerGroupId?: string;
  optionLabel?: string;
  revision: number;
  amountCents: number;
  source: AcceptanceSource;
  effectiveDate: string | null;
  recordedAt: string;
  bookingId: string;
  simulated: true;
};
export type AcceptAndBookInput = {
  acceptanceId: string;
  bookingId: string;
  proposalId: string;
  supplierId: string;
  reference: string;
  deposit: string;
  depositDue: string;
  balanceDue: string;
  installmentCount: number;
  source: string;
  effectiveDate: string | null;
  recordedAt: string;
  linkedSupplierId?: string;
};
export type BookingWorkspace = Workspace & {
  leads?: Lead[];
  acceptances?: Acceptance[];
  proposals?: Proposal[];
};
export type AcceptOutcome =
  | {kind: 'booked'; wonLeadId: string | null; note?: string}
  | {kind: 'unchanged'};

const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const sameReference = (a: string | undefined, b: string) =>
  (a ?? '').trim().toLowerCase() === b.trim().toLowerCase();

/** Same quote, supplier, reference and payment plan as the booking already recorded. */
function isIdenticalRetry(booking: Booking, input: AcceptAndBookInput) {
  const s = booking.schedule;
  let deposit: number;
  try {
    deposit = parseEurCents(input.deposit);
  } catch {
    return false;
  }
  const count = s?.balanceInstallments?.length ?? 1;
  return (
    booking.supplierId === input.supplierId &&
    sameReference(booking.reference, input.reference) &&
    !!s &&
    s.depositCents === deposit &&
    s.depositDue === input.depositDue &&
    s.balanceDue === input.balanceDue &&
    count === (input.installmentCount || 1)
  );
}

/** Leads answering this quote (or another option of its offer). Archived leads are never touched. */
function exactLeads(leads: Lead[], proposals: Proposal[], p: Proposal) {
  return leads.filter(
    (l) =>
      !isArchived(l) &&
      l.stage === 'proposal' &&
      l.tripId === p.tripId &&
      (l.proposalId === p.id ||
        (!!p.offerGroupId &&
          proposals.some((q) => q.id === l.proposalId && q.offerGroupId === p.offerGroupId))),
  );
}

export function acceptAndBook<T extends BookingWorkspace>(
  ws: T,
  travel: Travel,
  input: AcceptAndBookInput,
): {
  workspace: T & {travel: Travel; leads: Lead[]; acceptances: Acceptance[]};
  outcome: AcceptOutcome;
} {
  const proposals = ws.proposals ?? [],
    acceptances = ws.acceptances ?? [];
  const p = proposals.find((x) => x.id === input.proposalId);
  if (!p) throw Error('Quote not found.');
  const existing = travel.bookings.find((b) => b.proposalId === p.id);
  if (existing) {
    // A retry of the same conversion is a no-op; anything else would be a second booking.
    if (isIdenticalRetry(existing, input))
      return {
        workspace: ws as T & {travel: Travel; leads: Lead[]; acceptances: Acceptance[]},
        outcome: {kind: 'unchanged'},
      };
    throw Error(
      `This quote is already accepted and booked as ${existing.reference ?? existing.id}. Nothing was changed.`,
    );
  }
  if (
    p.offerGroupId &&
    travel.bookings.some((b) =>
      proposals.some((q) => q.id === b.proposalId && q.offerGroupId === p.offerGroupId),
    )
  )
    throw Error('An alternative in this offer has already been booked. Nothing was changed.');
  if (!acceptanceSources.some((s) => s === input.source))
    throw Error('Choose how the acceptance was received (acceptance source).');
  if (!Number.isFinite(Date.parse(input.recordedAt))) throw Error('Invalid recording time.');
  const recordedDay = new Date(input.recordedAt).toISOString().slice(0, 10);
  if (input.effectiveDate !== null) {
    if (!isDate(input.effectiveDate))
      throw Error('Enter a valid acceptance date or leave it unknown.');
    if (input.effectiveDate > recordedDay)
      throw Error('The acceptance date cannot be in the future.');
  }
  // Validity is judged on the known acceptance date; when unknown, on the day it was recorded.
  const acceptedAt = input.effectiveDate
    ? input.effectiveDate + 'T00:00:00.000Z'
    : input.recordedAt;
  const converted = convertProposal(travel, proposals, ws, {
    id: input.bookingId,
    proposalId: p.id,
    supplierId: input.supplierId,
    reference: input.reference,
    deposit: input.deposit,
    depositDue: input.depositDue,
    balanceDue: input.balanceDue,
    accepted: true,
    acceptedAt,
    linkedSupplierId: input.linkedSupplierId,
    balanceInstallmentCount: input.installmentCount,
  });
  const nextTravel = {
    ...converted,
    bookings: converted.bookings.map((b) =>
      b.id === input.bookingId ? {...b, acceptanceId: input.acceptanceId} : b,
    ),
  };
  const acceptance: Acceptance = {
    id: input.acceptanceId,
    proposalId: p.id,
    tripId: p.tripId,
    ...(p.offerGroupId ? {offerGroupId: p.offerGroupId} : {}),
    ...(p.optionLabel ? {optionLabel: p.optionLabel} : {}),
    revision: p.revision ?? 1,
    amountCents: p.amountCents,
    source: input.source as AcceptanceSource,
    effectiveDate: input.effectiveDate,
    recordedAt: input.recordedAt,
    bookingId: input.bookingId,
    simulated: true,
  };
  if (acceptances.some((a) => a.id === acceptance.id)) throw Error('Duplicate acceptance ID.');
  let leads = ws.leads ?? seedLeads(travel),
    wonLeadId: string | null = null,
    note: string | undefined;
  const candidates = exactLeads(leads, proposals, p);
  if (candidates.length === 1) {
    const l = candidates[0];
    leads = leads.map((x) => (x.id === l.id ? {...x, proposalId: p.id} : x));
    leads = moveLead(leads, {travel: nextTravel, proposals}, l.id, 'won');
    wonLeadId = l.id;
  } else if (candidates.length > 1) {
    note =
      'Several open inquiries point to this quote. The booking is recorded; review which inquiry it won.';
  }
  return {
    workspace: {...ws, travel: nextTravel, leads, acceptances: [...acceptances, acceptance]},
    outcome: {kind: 'booked', wonLeadId, ...(note ? {note} : {})},
  };
}

/** Quote-based bookings recorded before acceptance records existed: shown for review, never inferred. */
export function bookingsWithoutAcceptance(travel: Travel, acceptances: Acceptance[]): Booking[] {
  return travel.bookings.filter(
    (b) => b.proposalId && !acceptances.some((a) => a.bookingId === b.id),
  );
}
