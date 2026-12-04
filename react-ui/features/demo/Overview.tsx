import type {ReactNode} from 'react';
import {Icon} from '../../icons.tsx';
import {ArchiveRestore} from '../../archive-restore.tsx';
import {SampleDataLoader} from '../../sample-data.tsx';
import {Panel, Heading as SharedHeading} from '../../ui/layout.tsx';
import {Table} from '../../ui/table.tsx';
import {travelOf, type AppWorkspace} from '../../workspace.ts';
import type {Page, Navigate} from '../../app/route.ts';
import {DemoLaunchpad} from './DemoLaunchpad.tsx';

const currency = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
const Heading = (p: {title: string; description: string}) => (
  <SharedHeading eyebrow="ATLAS · TRAVEL OPERATIONS" {...p} />
);
function Metric({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: ReactNode;
  detail: string;
  icon: string;
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">
          <Icon name={icon} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
export function Overview({
  state,
  navigate,
  go,
  change,
}: {
  state: AppWorkspace;
  navigate: (p: Page) => void;
  go: Navigate;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
}) {
  const t = travelOf(state),
    balance = t.bookings.reduce((n, b) => n + b.total - b.paid, 0),
    gross = t.bookings.reduce((n, b) => n + b.total, 0),
    paid = gross - balance;
  return (
    <>
      <Heading
        title="Travel operations"
        description="Your agency workspace for research, customer journeys and commercial decisions."
      />
      <DemoLaunchpad travel={travelOf(state)} navigate={go} />
      <div className="metrics">
        <Metric
          icon="suppliers"
          label="Supplier records"
          value={state.suppliers.length}
          detail={state.importedAt ? 'Imported research' : 'Research names only'}
        />
        <Metric
          icon="customers"
          label="Customers"
          value={t.customers.length}
          detail="Synthetic records"
        />
        <Metric icon="trips" label="Trips" value={t.trips.length} detail="Planned journeys" />
        <Metric
          icon="bookings"
          label="Outstanding"
          value={currency(balance)}
          detail="Example booking balances"
        />
      </div>
      <section className="launchpad" aria-label="Showcase quick actions">
        <div>
          <p className="eyebrow">YOUR TRAVEL OPERATIONS HUB</p>
          <h2>From supplier research to a traveler-ready plan.</h2>
          <p>
            Plan journeys, evaluate suppliers and review your commercial decisions in one workspace.
          </p>
          <div className="actions">
            <button onClick={() => navigate('commercial')}>Start a commercial workflow</button>
            <button className="secondary" onClick={() => navigate('copilot')}>
              Explore Copilot
            </button>
          </div>
        </div>
        <div className="balance-panel">
          <span>Simulated booking value</span>
          <strong>{currency(gross)}</strong>
          <span>Collected: {currency(paid)}</span>
          <progress aria-label="Collected booking amount" value={paid} max={gross || 1} />
          <small>Outstanding: {currency(balance)}</small>
        </div>
      </section>
      <div className="split">
        <Panel title="Planned travel">
          <Table
            heads={['Destination', 'Departure', 'Return']}
            rows={[...t.trips]
              .sort((a, b) => a.start.localeCompare(b.start))
              .map((x) => [x.destination, x.start, x.end])}
          />
          <button className="secondary" onClick={() => navigate('trips')}>
            Manage trips
          </button>
        </Panel>
        <Panel title="Supplier data quality">
          <p>
            {state.suppliers.filter((s) => s.eligibility === null).length} records with Spain
            eligibility unknown.
          </p>
          <p>
            {state.suppliers.filter((s) => s.registration === 'pending_verification').length}{' '}
            registration records need review.
          </p>
          <button className="secondary" onClick={() => navigate('suppliers')}>
            Explore suppliers
          </button>
        </Panel>
      </div>
      <Panel title="Commercial workspace">
        <p>
          Compare manual quotes, review document evidence and build proposals using the same tested
          business engines.
        </p>
        <button onClick={() => navigate('commercial')}>Open commercial workflow</button>
      </Panel>
      <SampleDataLoader state={state} change={change} />
      <ArchiveRestore />
    </>
  );
}
