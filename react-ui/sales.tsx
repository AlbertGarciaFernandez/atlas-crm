import {ArchiveAction} from './archive.tsx';
import {explainMetrics} from '../src/metrics.ts';
import {isArchived} from '../src/sales.ts';
import {InquiryForm, InquiryActions} from './inquiries.tsx';
import {useState} from 'react';
import {
  stages,
  seedLeads,
  attachProposal,
  moveLead,
  nextStages,
  businessMetrics,
  type Stage,
} from '../src/sales.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
  analytics?: boolean;
  openTrip: (id: string) => void;
};
const labels: Record<Stage, string> = {
  new: 'New inquiry',
  qualified: 'Qualified',
  proposal: 'Proposal',
  won: 'Won (demo)',
  lost: 'Lost',
};
const money = (n: number | string) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(Number(n) / 100);
const rowsOf = (s: AppWorkspace) => s.leads ?? seedLeads(travelOf(s));
const context = (s: AppWorkspace) => ({travel: travelOf(s), proposals: s.proposals ?? []});
export function Sales({state, change, analytics = false, openTrip}: Props) {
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
  const explained = explainMetrics(
    t,
    rows,
    ctx.proposals,
    state.commercialLinks ?? [],
    state.commissionLedger ?? [],
  );
  const save = async (fn: (s: AppWorkspace) => AppWorkspace) => {
    setBusy(true);
    try {
      return await change(fn);
    } finally {
      setBusy(false);
    }
  };

  if (analytics)
    return (
      <>
        <div className="heading">
          <p>ATLAS · BUSINESS INTELLIGENCE</p>
          <h1 tabIndex={-1}>Business intelligence</h1>
          <div>
            Separate operational balances, open opportunities and illustrative commission estimates.
          </div>
        </div>
        <div className="metrics">
          {explained.map((x) => (
            <div className="metric-card" key={x.key} aria-label={x.label}>
              <span>{x.label}</span>
              <strong>{x.kind === 'money' ? money(x.value) : x.value}</strong>
              <small>{x.definition}</small>
              {x.unknown && (
                <small>
                  {x.unknown.count} unknown · {x.unknown.policy}
                </small>
              )}
              <details>
                <summary>Records behind this number ({x.records.length})</summary>
                <ul>
                  {x.records.map((r, i) => (
                    <li key={i}>
                      {r.label}
                      {r.amount !== undefined ? ' · ' + money(r.amount) : ''}
                      {r.note ? ' · ' + r.note : ''}
                    </li>
                  ))}
                </ul>
                {!x.records.length && <p>No records.</p>}
              </details>
            </div>
          ))}
        </div>
        <div className="split">
          <section className="panel">
            <h2>Booking collections</h2>
            <p>
              {money(m.paid)} collected of {money(m.bookingValue)}
            </p>
            <progress
              className="wide-progress"
              aria-label="Booking collections"
              max={m.bookingValue || 1}
              value={m.paid}
            />
            <p>{money(m.outstanding)} outstanding</p>
            <h2>Bookings by journey</h2>
            {t.trips.map((tr) => {
              const b = t.bookings.filter((x) => x.tripId === tr.id);
              const v = b.reduce((n, x) => n + x.total, 0);
              return (
                <div className="chart-row" key={tr.id}>
                  <span>{tr.destination}</span>
                  <strong>{money(v)}</strong>
                  <progress
                    aria-label={tr.destination + ' booking value'}
                    max={m.bookingValue || 1}
                    value={v}
                  />
                </div>
              );
            })}
          </section>
          <section className="panel">
            <h2>Sales pipeline</h2>
            {m.stageCounts.map((s) => (
              <div className="chart-row" key={s.stage}>
                <span>{labels[s.stage]}</span>
                <strong>{s.count}</strong>
                <progress
                  aria-label={labels[s.stage] + ' count'}
                  max={rows.length || 1}
                  value={s.count}
                />
              </div>
            ))}
            <p>
              {m.openCount} open · {m.won} won · {m.lost} lost
            </p>
            <p>
              {m.unknownCommission} linked quote(s) with unknown commission. Estimates are not
              earned income; opportunity budgets and proposal totals are not bookings.
            </p>
          </section>
        </div>
      </>
    );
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
      <section className="panel">
        <h2>New inquiry</h2>
        <InquiryForm state={state} change={change} openTrip={openTrip} />
      </section>
      <label className="pipeline-search">
        Search opportunities
        <input value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      <div className="kanban" aria-label="Sales stages">
        {stages.map((stage) => (
          <section className="kanban-column" key={stage}>
            <h2>
              {labels[stage]} <span>{filtered.filter((x) => x.stage === stage).length}</span>
            </h2>
            {filtered
              .filter((x) => x.stage === stage)
              .map((l) => (
                <article className="lead-card" key={l.id}>
                  <h3>{l.destination}</h3>
                  <small>{t.customers.find((c) => c.id === l.customerId)?.name ?? 'Unknown'}</small>
                  <strong>{money(l.budgetCents)}</strong>
                  <InquiryActions lead={l} state={state} change={change} openTrip={openTrip} />
                  <ArchiveAction lead={l} change={change} />
                  {['qualified', 'proposal'].includes(stage) && (
                    <label>
                      Linked proposal
                      <select
                        aria-label={'Proposal for ' + l.destination}
                        disabled={busy}
                        value={l.proposalId ?? ''}
                        onChange={(e) => {
                          const id = e.target.value;
                          if (id)
                            void save((s) => ({
                              ...s,
                              leads: attachProposal(rowsOf(s), context(s), l.id, id),
                            }));
                        }}
                      >
                        <option value="">Select proposal…</option>
                        {ctx.proposals
                          .filter(
                            (p) =>
                              !p.supersededBy &&
                              (!l.tripId || l.tripId === p.tripId) &&
                              t.trips.some(
                                (tr) => tr.id === p.tripId && tr.customerId === l.customerId,
                              ),
                          )
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title} · {p.status}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                  {nextStages(stage).length > 0 && (
                    <label>
                      Move stage
                      <select
                        aria-label={'Move ' + l.destination}
                        disabled={busy}
                        value=""
                        onChange={(e) => {
                          const next = e.target.value as Stage;
                          if (next)
                            void save((s) => ({
                              ...s,
                              leads: moveLead(rowsOf(s), context(s), l.id, next),
                            }));
                        }}
                      >
                        <option value="">Choose stage…</option>
                        {nextStages(stage).map((s) => (
                          <option key={s} value={s}>
                            {labels[s]}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </article>
              ))}
            {!filtered.some((x) => x.stage === stage) && (
              <p className="kanban-empty">No opportunities</p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
