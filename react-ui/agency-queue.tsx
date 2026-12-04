import {useState} from 'react';
import {localDate} from '../src/dates.ts';
import {inquiryQueue, agencyCalendar} from '../src/agency-queue.ts';
import {seedLeads, stages} from '../src/sales.ts';
import {InquiryForm, InquiryActions} from './inquiries.tsx';
import {ArchiveAction} from './archive.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';
import {eventRoute, type Navigate} from './app/route.ts';
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
  openTrip: (id: string) => void;
};
const today = () => localDate();
export function InquiryQueue({state, change, openTrip}: Props) {
  const t = travelOf(state),
    leads = state.leads ?? seedLeads(t),
    [query, setQuery] = useState(''),
    [stage, setStage] = useState('all'),
    [product, setProduct] = useState('all'),
    [source, setSource] = useState('all'),
    [adding, setAdding] = useState(false);
  const rows = inquiryQueue(leads, t, {query, stage, product, source});
  return (
    <>
      <div className="heading">
        <h1 tabIndex={-1}>Inquiry inbox</h1>
        <p>
          Capture and qualify requests across travel products. Source is manually recorded, not
          synchronized.
        </p>
      </div>
      <section className="panel">
        <div className="actions">
          <button onClick={() => setAdding(!adding)}>
            {adding ? 'Close intake' : 'New inquiry'}
          </button>
        </div>
        {adding && <InquiryForm state={state} change={change} openTrip={openTrip} />}
      </section>
      <section className="panel">
        <h2>Incoming requests</h2>
        <div className="fields">
          <label>
            Search inquiries
            <input value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label>
            Inquiry stage
            <select
              aria-label="Inquiry stage"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              <option value="all">All</option>
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Requested product
            <select
              aria-label="Requested product"
              value={product}
              onChange={(e) => setProduct(e.target.value)}
            >
              <option value="all">All</option>
              {[
                'disney',
                'universal',
                'cruise',
                'hotel',
                'flight',
                'transfer',
                'activity',
                'insurance',
                'other',
              ].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Intake source
            <select
              aria-label="Intake source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="all">All</option>
              {[...new Set(leads.map((l) => l.source ?? 'Unknown'))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <p>{rows.length} matching inquiries</p>
        {rows.map((l) => (
          <div className="reservation-record" key={l.id}>
            <h3>{l.destination}</h3>
            <p>
              {t.customers.find((c) => c.id === l.customerId)?.name} · {l.stage} · EUR{' '}
              {(l.budgetCents / 100).toFixed(2)}
            </p>
            <p>
              {l.source ?? 'Source unknown'} · {l.receivedAt?.slice(0, 10) ?? 'Date not recorded'} ·{' '}
              {l.brief?.products?.join(', ') || 'Products not specified'}
            </p>
            <InquiryActions lead={l} state={state} change={change} openTrip={openTrip} />
            <ArchiveAction lead={l} change={change} />
          </div>
        ))}
        {!rows.length && <p>No matching inquiries.</p>}
      </section>
    </>
  );
}
export function AgencyCalendar({state, go}: {state: AppWorkspace; go: Navigate}) {
  const [date, setDate] = useState(today()),
    [range, setRange] = useState('week'),
    [kind, setKind] = useState('all');
  const ref = date || today(),
    d = new Date(ref + 'T00:00:00Z'),
    start = range === 'month' ? ref.slice(0, 7) + '-01' : ref,
    end =
      range === 'month'
        ? new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10)
        : new Date(d.getTime() + (range === 'week' ? 6 : 0) * 86400000).toISOString().slice(0, 10);
  const rows = agencyCalendar(
    travelOf(state),
    state.services ?? [],
    state.tasks ?? [],
    today(),
  ).filter((r) => r.date >= start && r.date <= end && (kind === 'all' || r.kind === kind));
  return (
    <>
      <div className="heading">
        <h1 tabIndex={-1}>Agency calendar</h1>
        <p>One derived view of travel dates, payment deadlines, services and tasks.</p>
      </div>
      <section className="panel">
        <div className="fields">
          <label>
            Calendar date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Calendar range
            <select
              aria-label="Calendar range"
              value={range}
              onChange={(e) => setRange(e.target.value)}
            >
              <option value="day">Day</option>
              <option value="week">Next 7 days</option>
              <option value="month">Month</option>
            </select>
          </label>
          <label>
            Event type
            <select aria-label="Event type" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">All</option>
              {['departure', 'return', 'payment', 'service', 'task'].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        <h2>
          {start} to {end}
        </h2>
        {rows.map((r) => (
          <div className="customer-trip" key={r.id}>
            <div>
              <strong>
                {r.date} · {r.title}
              </strong>
              <small>
                {r.kind} · {r.status}
              </small>
            </div>
            <button className="secondary" onClick={() => go(eventRoute(r))}>
              {r.tripId ? 'Open travel file' : 'Open task'}
            </button>
          </div>
        ))}
        {!rows.length && <p>No events in this range.</p>}
      </section>
    </>
  );
}
