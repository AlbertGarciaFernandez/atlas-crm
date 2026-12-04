import type {Lead, Stage} from '../../../src/sales.ts';
import {nextStages} from '../../../src/sales.ts';
import {ArchiveAction} from '../../archive.tsx';
import {InquiryActions} from '../../inquiries.tsx';
import type {AppWorkspace, WorkspaceChange} from '../../workspace.ts';
import {context, labels, money} from './presentation.ts';

type Props = {
  lead: Lead;
  state: AppWorkspace;
  busy: boolean;
  change: WorkspaceChange;
  openTrip: (id: string) => void;
  onAttach: (leadId: string, proposalId: string) => void;
  onMove: (leadId: string, stage: Stage) => void;
};

export function OpportunityCard({lead, state, busy, change, openTrip, onAttach, onMove}: Props) {
  const {travel, proposals} = context(state);
  const customer = travel.customers.find((record) => record.id === lead.customerId);
  const stages = nextStages(lead.stage);
  const canAttach = lead.stage === 'qualified' || lead.stage === 'proposal';
  const matchingProposals = canAttach
    ? proposals.filter(
        (proposal) =>
          !proposal.supersededBy &&
          (!lead.tripId || lead.tripId === proposal.tripId) &&
          travel.trips.some(
            (trip) => trip.id === proposal.tripId && trip.customerId === lead.customerId,
          ),
      )
    : [];

  return (
    <article className="lead-card">
      <h3>{lead.destination}</h3>
      <small>{customer?.name ?? 'Unknown'}</small>
      <strong>{money(lead.budgetCents)}</strong>
      <InquiryActions lead={lead} state={state} change={change} openTrip={openTrip} />
      <ArchiveAction lead={lead} change={change} />
      {canAttach && (
        <label>
          Linked proposal
          <select
            aria-label={'Proposal for ' + lead.destination}
            disabled={busy}
            value={lead.proposalId ?? ''}
            onChange={(event) => {
              if (event.target.value) onAttach(lead.id, event.target.value);
            }}
          >
            <option value="">Select proposal…</option>
            {matchingProposals.map((proposal) => (
              <option key={proposal.id} value={proposal.id}>
                {proposal.title} · {proposal.status}
              </option>
            ))}
          </select>
        </label>
      )}
      {stages.length > 0 && (
        <label>
          Move stage
          <select
            aria-label={'Move ' + lead.destination}
            disabled={busy}
            value=""
            onChange={(event) => {
              const stage = stages.find((value) => value === event.target.value);
              if (stage) onMove(lead.id, stage);
            }}
          >
            <option value="">Choose stage…</option>
            {stages.map((stage) => (
              <option key={stage} value={stage}>
                {labels[stage]}
              </option>
            ))}
          </select>
        </label>
      )}
    </article>
  );
}
