// MOD-01 · Overview: the agency's day. Figures, alerts, departures, pipeline and activity all come from
// src/agency-overview.ts; each figure opens the module whose records add up to it.
import {agencyOverview, type OverviewKpi} from '../../../src/agency-overview.ts';
import {localDate} from '../../../src/dates.ts';
import {tripStatusLabel} from '../../../src/trip-status.ts';
import {eventRoute, type Navigate, type Page} from '../../app/route.ts';
import {Heading, Panel} from '../../ui/layout.tsx';
import {travelOf, type AppWorkspace} from '../../workspace.ts';

const eur = (cents: number) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(cents / 100);
const longDate = (day: string) =>
  new Date(day + 'T12:00:00').toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
const when = (at: string) =>
  new Date(at).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
const kpiPage: Record<OverviewKpi['key'], Page> = {
  inquiries: 'inquiries',
  pipeline: 'sales',
  departures: 'calendar',
  balances: 'bookings',
  commission: 'commission-ledger',
  tasks: 'tasks',
};
const kindLabel = {
  departure: 'Departure',
  return: 'Return',
  payment: 'Payment due',
  service: 'Service deadline',
  task: 'Task',
};
const stageLabel = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  won: 'Won',
  lost: 'Lost',
};

export function Overview({
  state,
  navigate,
  go,
}: {
  state: AppWorkspace;
  navigate: (p: Page) => void;
  go: Navigate;
}) {
  const today = localDate();
  const o = agencyOverview({...state, travel: travelOf(state)}, today);
  const empty = !travelOf(state).trips.length && !(state.leads ?? []).length;
  return (
    <>
      <Heading
        eyebrow="ATLAS · OVERVIEW"
        title="Today at the agency"
        description={`${longDate(today)}. What needs attention, who travels next and how sales and collections stand.`}
      />
      <div className="overview-actions">
        <button onClick={() => navigate('inquiries')}>New inquiry</button>
        <button className="secondary" onClick={() => navigate('customers')}>
          Customers
        </button>
        <button className="secondary" onClick={() => navigate('trips')}>
          Travel files
        </button>
      </div>
      <div className="metrics overview-kpis" aria-label="Agency figures" role="group">
        {o.kpis.map((k) => (
          <button
            key={k.key}
            type="button"
            className="metric-card metric-link"
            onClick={() => navigate(kpiPage[k.key])}
            aria-describedby={'kpi-rule-' + k.key}
          >
            <span>{k.label}</span>
            <strong>{k.money ? eur(k.value) : k.value}</strong>
            <small>{k.detail}</small>
            {k.late > 0 && (
              <small className="alert-high">
                {k.money ? eur(k.late) + ' overdue' : k.late + ' overdue'}
              </small>
            )}
          </button>
        ))}
      </div>
      <details className="kpi-rules">
        <summary>How these figures are counted</summary>
        <dl>
          {o.kpis.map((k) => (
            <div key={k.key}>
              <dt>{k.label}</dt>
              <dd id={'kpi-rule-' + k.key}>{k.rule}</dd>
            </div>
          ))}
        </dl>
      </details>
      {empty && (
        <Panel title="Start your workspace">
          <p>
            Add a customer or log the first inquiry; trips, quotes and payments build up from there.
            Settings → Sample workspaces loads a complete agency to explore.
          </p>
        </Panel>
      )}
      <div className="split">
        <Panel title="Needs attention">
          {o.attention.length ? (
            <ul className="overview-list">
              {o.attention.slice(0, 7).map((a) => {
                const trip = travelOf(state).trips.find((t) => t.id === a.tripId);
                return (
                  <li key={a.id}>
                    <div>
                      <strong>{a.title}</strong>
                      <small>
                        {trip ? trip.destination + ' · ' : ''}
                        <span className={a.due < today ? 'alert-high' : undefined}>
                          {a.due < today
                            ? 'overdue since '
                            : a.due === today
                              ? 'due today '
                              : 'due '}
                          {a.due === today ? '' : a.due}
                        </span>
                      </small>
                    </div>
                    <button
                      type="button"
                      className="secondary"
                      aria-label={'Open: ' + a.title}
                      onClick={() => go(eventRoute({kind: a.kind, tripId: a.tripId, id: a.id}))}
                    >
                      Open
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>Nothing is due in the next 14 days.</p>
          )}
          {o.attention.length > 7 && (
            <button className="link-button" onClick={() => navigate('alerts')}>
              All {o.attention.length} alerts
            </button>
          )}
        </Panel>
        <Panel title="Pipeline">
          <table className="overview-pipeline">
            <thead>
              <tr>
                <th scope="col">Stage</th>
                <th scope="col">Inquiries</th>
                <th scope="col">Budget</th>
              </tr>
            </thead>
            <tbody>
              {o.pipeline.map((r) => (
                <tr key={r.stage}>
                  <th scope="row">{stageLabel[r.stage]}</th>
                  <td>{r.count}</td>
                  <td>{eur(r.budgetCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="link-button" onClick={() => navigate('sales')}>
            Open the sales pipeline
          </button>
        </Panel>
      </div>
      <Panel title="Next 14 days" label="Next 14 days">
        {o.calendar.length ? (
          <ol className="overview-calendar">
            {o.calendar.map((d) => (
              <li key={d.date}>
                <h3>
                  <time dateTime={d.date}>
                    {new Date(d.date + 'T12:00:00').toLocaleDateString('en-GB', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </time>
                </h3>
                <ul>
                  {d.entries.map((e) => (
                    <li key={e.id}>
                      <span className="cell-note">{kindLabel[e.kind]}</span>
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => go(eventRoute(e))}
                      >
                        {e.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        ) : (
          <p>No departures, payments, deadlines or tasks in the next 14 days.</p>
        )}
        <button className="link-button" onClick={() => navigate('calendar')}>
          Open the agency calendar
        </button>
      </Panel>
      <Panel title="Upcoming and current trips">
        {o.departures.length ? (
          <table className="overview-departures">
            <thead>
              <tr>
                <th scope="col">Trip</th>
                <th scope="col">Customer</th>
                <th scope="col">Dates</th>
                <th scope="col">Status</th>
                <th scope="col">Balance due</th>
              </tr>
            </thead>
            <tbody>
              {o.departures.map((d) => (
                <tr key={d.tripId}>
                  <th scope="row">
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => go({module: 'trips', entityId: d.tripId, panel: 'overview'})}
                    >
                      {d.destination}
                    </button>
                  </th>
                  <td>{d.customerName}</td>
                  <td>
                    {d.start} → {d.end}
                  </td>
                  <td>
                    <span className={'trip-status trip-status-' + d.status}>
                      {tripStatusLabel[d.status]}
                    </span>
                  </td>
                  <td>
                    {d.outstandingCents === null
                      ? 'Not booked yet'
                      : d.outstandingCents
                        ? eur(d.outstandingCents)
                        : 'Paid in full'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No trips ahead.</p>
        )}
      </Panel>
      <Panel title="Recent activity">
        {o.activity.length ? (
          <ol className="file-activity">
            {o.activity.map((e, i) => (
              <li key={e.at + e.title + i}>
                <time dateTime={e.at}>{when(e.at)}</time>
                <div>
                  <strong>{e.title}</strong>
                  <small>
                    {e.destination} · {e.detail}
                  </small>
                </div>
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Open ${e.destination}: ${e.title}`}
                  onClick={() =>
                    go({module: 'trips', entityId: e.tripId, panel: e.panel ?? 'activity'})
                  }
                >
                  Open
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p>Nothing recorded yet.</p>
        )}
      </Panel>
    </>
  );
}
