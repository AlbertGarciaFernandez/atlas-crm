// One entry point for every way of changing a pipeline stage (selector, drag and drop, table).
// The board never takes a shortcut the quote and booking commands would refuse: "Won" needs the
// exact local acceptance and booking recorded by acceptAndBook (ADR-03), never an inferred one.
import type {Proposal} from '../documents.ts';
import type {Travel} from '../travel.ts';
import {isArchived, moveLead, nextStages, seedLeads, type Lead, type Stage} from '../sales.ts';
import type {Acceptance} from './booking.ts';

export type PipelineWorkspace = {
  leads?: Lead[];
  proposals?: Proposal[];
  acceptances?: Acceptance[];
};
/** What the operator must do instead when a move is refused. */
export type StageRemedy = 'attach-proposal' | 'accept-and-book' | 'none';
export type StageCheck =
  | {ok: true; proposalId?: string}
  | {ok: false; reason: string; remedy: StageRemedy};

/** The acceptance that answers this lead's quote (or another option of the same offer) on its own trip. */
function acceptanceFor(
  lead: Lead,
  travel: Travel,
  proposals: Proposal[],
  acceptances: Acceptance[],
) {
  const current = proposals.find((p) => p.id === lead.proposalId);
  if (!current || !lead.tripId) return undefined;
  return acceptances.find((a) => {
    if (a.tripId !== lead.tripId) return false;
    const sameQuote =
      a.proposalId === current.id ||
      (!!current.offerGroupId && a.offerGroupId === current.offerGroupId);
    const booking = travel.bookings.find((b) => b.id === a.bookingId);
    return (
      sameQuote &&
      !!booking &&
      booking.tripId === lead.tripId &&
      booking.proposalId === a.proposalId
    );
  });
}

/** Decide, without writing, whether a stage change is allowed and what is missing if not. */
export function checkStageMove(
  ws: PipelineWorkspace,
  travel: Travel,
  leadId: string,
  to: Stage,
): StageCheck {
  const rows = ws.leads ?? seedLeads(travel),
    proposals = ws.proposals ?? [];
  const lead = rows.find((l) => l.id === leadId);
  if (!lead)
    return {ok: false, reason: 'This inquiry no longer exists. Reload the board.', remedy: 'none'};
  if (isArchived(lead))
    return {
      ok: false,
      reason: 'Archived inquiries stay off the board. Reactivate it first.',
      remedy: 'none',
    };
  if (lead.stage === to)
    return {ok: false, reason: 'The inquiry is already in this stage.', remedy: 'none'};
  if (!nextStages(lead.stage).includes(to))
    return {
      ok: false,
      reason: `An inquiry cannot move from ${lead.stage} to ${to}.`,
      remedy: 'none',
    };
  if (to === 'proposal' || to === 'won') {
    const p = proposals.find((x) => x.id === lead.proposalId),
      trip = travel.trips.find((x) => x.id === lead.tripId);
    if (
      !p ||
      p.supersededBy ||
      !trip ||
      p.tripId !== trip.id ||
      trip.customerId !== lead.customerId
    )
      return {
        ok: false,
        reason: 'Link the current quote for this customer’s trip before moving to Proposal.',
        remedy: 'attach-proposal',
      };
  }
  if (to === 'won') {
    const a = acceptanceFor(lead, travel, proposals, ws.acceptances ?? []);
    if (!a)
      return {
        ok: false,
        reason:
          'Won needs the customer’s acceptance and the booking recorded together. Use Accept & book on the quote; an older booking is never taken as an acceptance.',
        remedy: 'accept-and-book',
      };
    return {ok: true, proposalId: a.proposalId};
  }
  return {ok: true};
}

/** Apply a stage change after checking it against the snapshot being saved. Throws the same reason the check gives. */
export function changeStage<T extends PipelineWorkspace>(
  ws: T,
  travel: Travel,
  leadId: string,
  to: Stage,
): T & {leads: Lead[]} {
  const check = checkStageMove(ws, travel, leadId, to);
  if (!check.ok) throw Error(check.reason);
  let rows = ws.leads ?? seedLeads(travel);
  // Won follows the option that was actually accepted, as acceptAndBook does.
  if (check.proposalId)
    rows = rows.map((l) => (l.id === leadId ? {...l, proposalId: check.proposalId!} : l));
  return {...ws, leads: moveLead(rows, {travel, proposals: ws.proposals ?? []}, leadId, to)};
}

/** Stages offered for a card: every allowed transition, each with its check, so the UI can explain refusals. */
export function stageOptions(
  ws: PipelineWorkspace,
  travel: Travel,
  leadId: string,
): {stage: Stage; check: StageCheck}[] {
  const lead = (ws.leads ?? seedLeads(travel)).find((l) => l.id === leadId);
  if (!lead) return [];
  return nextStages(lead.stage).map((stage) => ({
    stage,
    check: checkStageMove(ws, travel, leadId, stage),
  }));
}
