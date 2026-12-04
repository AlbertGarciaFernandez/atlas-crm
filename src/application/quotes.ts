// One command for every operational way of creating a quote. Each entry point (quick, itemized,
// revision, alternatives, sourcing, global proposals, commercial workflow) goes through here so
// the inquiry link follows a single rule: link the one open inquiry, ask when there are several.
import {addProposal, type Proposal} from '../documents.ts';
import {createDetailedProposal, type LineInput} from '../reservations.ts';
import {createOffer, type OfferInput} from '../offers.ts';
import {attachProposal, isArchived, moveLead, seedLeads, type Lead} from '../sales.ts';
import type {Travel} from '../travel.ts';

export type QuoteWorkspace = {proposals?: Proposal[]; leads?: Lead[]};
export type QuoteInput =
  | {kind: 'quick'; id: string; tripId: string; title: string; amount: string}
  | {
      kind: 'detailed';
      id: string;
      tripId: string;
      title: string;
      lines: LineInput[];
      previousId?: string;
      validUntil?: string;
      inclusions?: string;
      exclusions?: string;
    }
  | ({kind: 'offer'} & OfferInput);
/** undefined: link automatically when unambiguous · string: that inquiry · null: explicitly no inquiry. */
export type LeadChoice = string | null | undefined;

export class QuoteLeadChoiceRequired extends Error {
  readonly candidates: Lead[];
  constructor(candidates: Lead[]) {
    super(
      `This trip has ${candidates.length} open inquiries. Choose which one this quote answers, or save it without an inquiry.`,
    );
    this.candidates = candidates;
  }
}

/** Open inquiries on the trip that a new quote (or a revision of previousId) could answer. */
export function quoteLeadCandidates(rows: Lead[], tripId: string, previousId?: string): Lead[] {
  return rows.filter(
    (l) =>
      !isArchived(l) &&
      l.tripId === tripId &&
      ['qualified', 'proposal'].includes(l.stage) &&
      (l.proposalId === null || (!!previousId && l.proposalId === previousId)),
  );
}

/** Link an already created quote to its inquiry using the shared rule. */
export function linkQuote<T extends QuoteWorkspace>(
  ws: T,
  travel: Travel,
  tripId: string,
  proposalId: string,
  choice?: LeadChoice,
  previousId?: string,
): T & {leads: Lead[]} {
  const rows = ws.leads ?? seedLeads(travel),
    proposals = ws.proposals ?? [];
  if (choice === null) return {...ws, leads: rows};
  const candidates = quoteLeadCandidates(rows, tripId, previousId);
  let target: Lead | undefined;
  if (choice === undefined) {
    if (candidates.length > 1) throw new QuoteLeadChoiceRequired(candidates);
    target = candidates[0];
  } else {
    target = candidates.find((l) => l.id === choice);
    if (!target) throw Error('The selected inquiry is not an open inquiry for this trip.');
  }
  if (!target) return {...ws, leads: rows};
  const ctx = {travel, proposals};
  const linked = attachProposal(rows, ctx, target.id, proposalId);
  return {
    ...ws,
    leads: target.stage === 'qualified' ? moveLead(linked, ctx, target.id, 'proposal') : linked,
  };
}

/** Create a draft quote and link its inquiry in one step. Drafts are never approved or accepted here. */
export function createQuote<T extends QuoteWorkspace>(
  ws: T,
  travel: Travel,
  input: QuoteInput,
  choice?: LeadChoice,
): T & {proposals: Proposal[]; leads: Lead[]} {
  const rows = ws.proposals ?? [],
    tripIds = travel.trips.map((t) => t.id);
  let proposals: Proposal[], linkId: string, previousId: string | undefined;
  if (input.kind === 'quick') {
    proposals = addProposal(rows, tripIds, input);
    linkId = input.id;
  } else if (input.kind === 'detailed') {
    const {kind: _, ...detail} = input;
    proposals = createDetailedProposal(rows, travel, detail);
    linkId = input.id;
    previousId = input.previousId;
  } else {
    const {kind: _, ...offer} = input;
    proposals = createOffer(rows, travel, offer);
    linkId = offer.options[0]?.id ?? '';
  }
  return {
    ...linkQuote({...ws, proposals}, travel, input.tripId, linkId, choice, previousId),
    proposals,
  };
}
