import {explainMetrics} from '../../../src/metrics.ts';
import {businessMetrics} from '../../../src/sales.ts';
import type {AppWorkspace} from '../../workspace.ts';
import {context, labels, money, rowsOf} from './presentation.ts';

export function SalesAnalytics({state}: {state: AppWorkspace}) {
  const {travel: t, proposals} = context(state);
  const rows = rowsOf(state);
  const links = state.commercialLinks ?? [];
  const m = businessMetrics(t, rows, proposals, links);
  const explained = explainMetrics(t, rows, proposals, links, state.commissionLedger ?? []);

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
            {m.unknownCommission} linked quote(s) with unknown commission. Estimates are not earned
            income; opportunity budgets and proposal totals are not bookings.
          </p>
        </section>
      </div>
    </>
  );
}
