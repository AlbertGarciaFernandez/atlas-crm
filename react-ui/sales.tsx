import {OpportunityCard} from './features/sales/OpportunityCard.tsx';
import {NewInquiryDialog} from './features/sales/NewInquiryDialog.tsx';
import {context, labels, money, rowsOf} from './features/sales/presentation.ts';
import {isArchived} from '../src/sales.ts';
import {useState} from 'react';
import {stages, attachProposal, businessMetrics, type Stage} from '../src/sales.ts';
import {changeStage, checkStageMove, type StageRemedy} from '../src/application/pipeline.ts';
import {StageSelect} from './features/sales/StageSelect.tsx';
import {Table} from './ui/table.tsx';
import {useStageDrag} from './features/sales/useStageDrag.ts';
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
    [search, setSearch] = useState(''),
    [refusals, setRefusals] = useState<Record<string, {reason: string; remedy: StageRemedy}>>({}),
    [announce, setAnnounce] = useState(''),
    [view, setView] = useState<'board' | 'table'>('board');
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

  /** Every stage change (selector, drag and drop) goes through the same checked command. */
  async function move(leadId: string, stage: Stage): Promise<boolean> {
    const lead = rows.find((l) => l.id === leadId);
    const check = checkStageMove(state, t, leadId, stage);
    if (!check.ok) {
      setRefusals((r) => ({...r, [leadId]: {reason: check.reason, remedy: check.remedy}}));
      setAnnounce(`${lead?.destination ?? 'Inquiry'} was not moved. ${check.reason}`);
      return false;
    }
    if (
      stage === 'lost' &&
      !confirm(
        `Mark ${lead?.destination ?? 'this inquiry'} as lost? It can be moved back to Qualified later.`,
      )
    )
      return false;
    setRefusals(({[leadId]: _, ...rest}) => rest);
    const ok = await save((snapshot) => ({
      ...snapshot,
      ...changeStage(snapshot, travelOf(snapshot), leadId, stage),
    }));
    setAnnounce(
      ok
        ? `${lead?.destination ?? 'Inquiry'} moved to ${labels[stage]}.`
        : `${lead?.destination ?? 'Inquiry'} was not moved.`,
    );
    return ok;
  }
  const {drag, handleProps} = useStageDrag(move, busy);
  // While dragging, each column says whether the drop would be accepted (same check as the drop).
  const dropState = (stage: Stage) => {
    if (!drag || stage === drag.from) return undefined;
    return checkStageMove(state, t, drag.leadId, stage).ok ? 'drop-allowed' : 'drop-refused';
  };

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
        <div className="view-switch" role="group" aria-label="Pipeline view">
          <button
            type="button"
            className="secondary"
            aria-pressed={view === 'board'}
            onClick={() => setView('board')}
          >
            Board
          </button>
          <button
            type="button"
            className="secondary"
            aria-pressed={view === 'table'}
            onClick={() => setView('table')}
          >
            Table
          </button>
        </div>
        <NewInquiryDialog state={state} change={change} />
      </div>
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
      {drag && (
        <p className="small-note" role="status">
          Drop on a highlighted stage, or press Escape to cancel.
        </p>
      )}
      {view === 'board' && (
        <div className="kanban" aria-label="Sales stages">
          {stages.map((stage) => {
            const opportunities = filtered.filter((lead) => lead.stage === stage);
            return (
              <section
                className={['kanban-column', dropState(stage), drag?.over === stage && 'drop-over']
                  .filter(Boolean)
                  .join(' ')}
                data-stage={stage}
                key={stage}
              >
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
                    refusal={refusals[lead.id]}
                    dragging={drag?.leadId === lead.id}
                    dragHandle={handleProps(lead.id, lead.stage)}
                  />
                ))}
                {opportunities.length === 0 && <p className="kanban-empty">No opportunities</p>}
              </section>
            );
          })}
        </div>
      )}
      {view === 'table' && (
        <div className="pipeline-table">
          {/* Each row is one inquiry; no totals, so alternative options of one offer are never added up. */}
          <Table
            heads={['Destination', 'Customer', 'Stage', 'Budget', 'Quote', 'Received', 'Move']}
            rows={filtered.map((lead) => {
              const quote = ctx.proposals.find((p) => p.id === lead.proposalId);
              return [
                <strong key="d">{lead.destination}</strong>,
                t.customers.find((c) => c.id === lead.customerId)?.name ?? 'Unknown',
                labels[lead.stage],
                money(lead.budgetCents),
                quote ? `${quote.title} · ${quote.status}` : '—',
                lead.receivedAt ? new Date(lead.receivedAt).toLocaleDateString() : '—',
                <div key="m">
                  <StageSelect lead={lead} busy={busy} onMove={move} />
                  {refusals[lead.id] && (
                    <p className="stage-refusal" role="alert">
                      {refusals[lead.id].reason}
                    </p>
                  )}
                </div>,
              ];
            })}
          />
        </div>
      )}
    </>
  );
}
