import {labels, money} from './features/sales/presentation.ts';
import {routeHash} from './app/route.ts';
import {useState} from 'react';
import {inquiryQueue} from '../src/agency-queue.ts';
import {isArchived, seedLeads, stages} from '../src/sales.ts';
import {InquiryForm, InquiryActions} from './inquiries.tsx';
import {ArchiveAction} from './archive.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';
import {Drawer} from './ui/drawer.tsx';
import {Table} from './ui/table.tsx';
import {useStoredState} from './ui/stored-state.ts';
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
  openTrip: (id: string) => void;
};
export function InquiryQueue({state, change, openTrip}: Props) {
  const t = travelOf(state),
    leads = state.leads ?? seedLeads(t),
    [query, setQuery] = useState(''),
    [stage, setStage] = useStoredState('inquiry-stage', 'all'),
    [product, setProduct] = useStoredState('inquiry-product', 'all'),
    [source, setSource] = useStoredState('inquiry-source', 'all'),
    [sort, setSort] = useStoredState('inquiry-sort', 'received'),
    [selected, setSelected] = useState(''),
    [adding, setAdding] = useState(false);
  const found = inquiryQueue(leads, t, {query, stage, product, source}),
    rows =
      sort === 'budget'
        ? [...found].sort((a, b) => b.budgetCents - a.budgetCents)
        : sort === 'destination'
          ? [...found].sort((a, b) => a.destination.localeCompare(b.destination))
          : found,
    open = leads.find((l) => l.id === selected && !isArchived(l));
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
          <a className="text-button" href={routeHash({module: 'intake'})}>
            Customer request form
          </a>
          <a className="text-button" href={routeHash({module: 'archive'})}>
            Archived inquiries
          </a>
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
          <label>
            Sort inquiries
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="received">Newest first</option>
              <option value="budget">Highest budget</option>
              <option value="destination">Destination A–Z</option>
            </select>
          </label>
        </div>
        <p>{rows.length} matching inquiries</p>
        {rows.length > 0 && (
          <Table
            heads={[
              'Destination',
              'Customer',
              'Stage',
              'Budget',
              'Source',
              'Received',
              'Products',
              '',
            ]}
            rows={rows.map((l) => [
              <strong key="d">{l.destination}</strong>,
              t.customers.find((c) => c.id === l.customerId)?.name,
              labels[l.stage],
              money(l.budgetCents),
              l.source ?? 'Source unknown',
              l.receivedAt?.slice(0, 10) ?? 'Date not recorded',
              l.brief?.products?.join(', ') || 'Products not specified',
              <button key="o" type="button" className="secondary" onClick={() => setSelected(l.id)}>
                Open
              </button>,
            ])}
          />
        )}
        {!rows.length && <p>No matching inquiries.</p>}
      </section>
      {open && (
        <Drawer title={open.destination} onClose={() => setSelected('')}>
          <p>
            {t.customers.find((c) => c.id === open.customerId)?.name} · {labels[open.stage]} ·{' '}
            {money(open.budgetCents)} · {open.source ?? 'Source unknown'}
          </p>
          <InquiryActions lead={open} state={state} change={change} openTrip={openTrip} />
          <ArchiveAction lead={open} change={change} />
        </Drawer>
      )}
    </>
  );
}
