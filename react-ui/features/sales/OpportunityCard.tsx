import {useRef, useState, type HTMLAttributes} from 'react';
import type {Lead, Stage} from '../../../src/sales.ts';
import {nextStages} from '../../../src/sales.ts';
import type {StageRemedy} from '../../../src/application/pipeline.ts';
import {Drawer} from '../../ui/drawer.tsx';
import {ArchiveAction} from '../../archive.tsx';
import {InquiryActions} from '../../inquiries.tsx';
import type {AppWorkspace, WorkspaceChange} from '../../workspace.ts';
import {context, money} from './presentation.ts';
import {profileOf} from '../../../src/customers.ts';
import {openCustomer} from '../../open-customer.ts';
import {StageSelect} from './StageSelect.tsx';

type Props = {
  lead: Lead;
  state: AppWorkspace;
  busy: boolean;
  change: WorkspaceChange;
  openTrip: (id: string) => void;
  onAttach: (leadId: string, proposalId: string) => void;
  onMove: (leadId: string, stage: Stage) => Promise<boolean>;
  refusal?: {reason: string; remedy: StageRemedy};
  dragging?: boolean;
  dragHandle?: HTMLAttributes<HTMLButtonElement>;
};

/** CRM-04 · Compact card: what decides the next step stays visible, the rest folds into "Details & actions". */
export function OpportunityCard({
  lead,
  state,
  busy,
  change,
  openTrip,
  onAttach,
  onMove,
  refusal,
  dragging,
  dragHandle,
}: Props) {
  const {travel, proposals} = context(state);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState(false);
  const proposalSelect = useRef<HTMLSelectElement>(null);
  const customer = travel.customers.find((record) => record.id === lead.customerId);
  const linked = proposals.find((p) => p.id === lead.proposalId);
  const trip = travel.trips.find((record) => record.id === lead.tripId);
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

  function chooseQuote() {
    setOpen(true);
    requestAnimationFrame(() => proposalSelect.current?.focus());
  }

  return (
    <article
      className={dragging ? 'lead-card dragging' : 'lead-card'}
      onClick={(e) => {
        // A click on the card itself (not on one of its controls) opens the side panel.
        if (
          !(e.target as HTMLElement).closest('button,a,select,input,label,summary,details,dialog')
        )
          setPanel(true);
      }}
    >
      <div className="lead-card-head">
        <h3>{lead.destination}</h3>
        {nextStages(lead.stage).length > 0 && dragHandle && (
          <button
            type="button"
            className="drag-handle"
            aria-label={'Drag ' + lead.destination}
            title="Drag to another stage. With the keyboard, use Move stage."
            tabIndex={-1}
            disabled={busy}
            {...dragHandle}
          >
            ⠿
          </button>
        )}
      </div>
      <p className="lead-card-meta">
        {customer ? (
          <button
            type="button"
            className="text-button"
            aria-label={'Open customer ' + customer.name}
            onClick={() => openCustomer(customer.id)}
          >
            {customer.name}
          </button>
        ) : (
          <span>Unknown</span>
        )}
        <strong>{money(lead.budgetCents)}</strong>
      </p>
      <small className="lead-card-quote">
        {[
          trip ? 'Travels ' + trip.start : '',
          lead.source ?? '',
          customer ? profileOf(customer).phone : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </small>
      {linked && (
        <small className="lead-card-quote">
          Quote: {linked.title} · {linked.status}
        </small>
      )}
      <button type="button" className="secondary" onClick={() => setPanel(true)}>
        Preview
      </button>
      {panel && (
        <Drawer title={lead.destination} onClose={() => setPanel(false)}>
          <p>
            {customer?.name ?? 'Unknown'} · {money(lead.budgetCents)}
            {linked && ` · Quote: ${linked.title} · ${linked.status}`}
          </p>
          <StageSelect lead={lead} busy={busy} onMove={onMove} />
          {refusal && (
            <p className="stage-refusal" role="alert">
              {refusal.reason}
            </p>
          )}
          <InquiryActions lead={lead} state={state} change={change} openTrip={openTrip} />
          <ArchiveAction lead={lead} change={change} />
        </Drawer>
      )}
      <StageSelect lead={lead} busy={busy} onMove={onMove} />
      {refusal && (
        <div className="stage-refusal" role="alert">
          <p>{refusal.reason}</p>
          {refusal.remedy === 'accept-and-book' && lead.tripId && (
            <button type="button" className="secondary" onClick={() => openTrip(lead.tripId!)}>
              Open trip quotes
            </button>
          )}
          {refusal.remedy === 'attach-proposal' && canAttach && (
            <button type="button" className="secondary" onClick={chooseQuote}>
              Choose a linked quote
            </button>
          )}
        </div>
      )}
      <details className="card-more" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>Details &amp; actions</summary>
        <InquiryActions lead={lead} state={state} change={change} openTrip={openTrip} />
        <ArchiveAction lead={lead} change={change} />
        {canAttach && (
          <label>
            Linked proposal
            <select
              ref={proposalSelect}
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
      </details>
    </article>
  );
}
