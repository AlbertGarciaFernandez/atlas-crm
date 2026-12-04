import {OpportunityCard} from './features/sales/OpportunityCard.tsx';
import {NewInquiryDialog} from './features/sales/NewInquiryDialog.tsx';
import {context, labels, money, rowsOf} from './features/sales/presentation.ts';
import {isArchived} from '../src/sales.ts';
import {useState} from 'react';
import {stages, attachProposal, moveLead, businessMetrics, type Stage} from '../src/sales.ts';
import {travelOf, type AppWorkspace, type WorkspaceChange} from './workspace.ts';
type Props = {
  state: AppWorkspace;
  change: WorkspaceChange;
  openTrip: (id: string) => void;
};
export function Sales({state, change, openTrip}: Props) {
  const t = travelOf(state),
    rows = rowsOf(state),
    ctx = context(state),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState('');
  const filtered = rows
    .filter((l) => !isArchived(l))
    .filter((l) =>
      (l.destination + ' ' + (t.customers.find((c) => c.id === l.customerId)?.name ?? ''))
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
  const m = businessMetrics(t, rows, ctx.proposals, state.commercialLinks ?? []);
  const save = async (fn: (s: AppWorkspace) => AppWorkspace) => {
    setBusy(true);
    try {
      return await change(fn);
    } finally {
      setBusy(false);
    }
  };

  function attach(leadId: string, proposalId: string) {
    void save((snapshot) => ({
      ...snapshot,
      leads: attachProposal(rowsOf(snapshot), context(snapshot), leadId, proposalId),
    }));
  }

  function move(leadId: string, stage: Stage) {
    void save((snapshot) => ({
      ...snapshot,
      leads: moveLead(rowsOf(snapshot), context(snapshot), leadId, stage),
    }));
  }

  return (
    <>
      <div className="heading">
        <p>ATLAS · COMMERCIAL OPERATIONS</p>
        <h1 tabIndex={-1}>Sales pipeline</h1>
        <div>
          Track customer inquiries and progress through reviewed proposals. No real booking is
          created by moving a card.
        </div>
      </div>
      <div className="metrics">
        <div className="metric-card">
          <span>Open opportunities</span>
          <strong>{m.openCount}</strong>
        </div>
        <div className="metric-card">
          <span>Open budget</span>
          <strong>{money(m.openBudget)}</strong>
        </div>
        <div className="metric-card">
          <span>Won (demo)</span>
          <strong>{m.won}</strong>
        </div>
      </div>
      <div className="journey-toolbar">
        <label className="pipeline-search">
          Search opportunities
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <NewInquiryDialog state={state} change={change} />
      </div>
      <div className="kanban" aria-label="Sales stages">
        {stages.map((stage) => {
          const opportunities = filtered.filter((lead) => lead.stage === stage);
          return (
            <section className="kanban-column" key={stage}>
              <h2>
                {labels[stage]} <span>{opportunities.length}</span>
              </h2>
              {opportunities.map((lead) => (
                <OpportunityCard
                  key={lead.id}
                  lead={lead}
                  state={state}
                  busy={busy}
                  change={change}
                  openTrip={openTrip}
                  onAttach={attach}
                  onMove={move}
                />
              ))}
              {opportunities.length === 0 && <p className="kanban-empty">No opportunities</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}
