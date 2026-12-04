// TASS-03 · Trip files with their derived status, filters and a direct link to each file.
import {useState} from 'react';
import {localDate} from '../../../src/dates.ts';
import {
  tripFiles,
  tripStatusLabel,
  tripStatuses,
  type TripFileFilter,
} from '../../../src/trip-status.ts';
import {routeHash} from '../../app/route.ts';
import {Table} from '../../ui/table.tsx';
import {travelOf, type AppWorkspace} from '../../workspace.ts';

const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);

export function TripFileList({state}: {state: AppWorkspace}) {
  const t = travelOf(state),
    [filter, setFilter] = useState<TripFileFilter>({status: 'all', customerId: '', query: ''});
  const rows = tripFiles(t, state.services ?? [], localDate(), filter);
  return (
    <section className="panel trip-files" aria-labelledby="trip-files-title">
      <h2 id="trip-files-title">Trip files</h2>
      <p className="small-note">
        Status is worked out from today’s local date, bookings and services; it is not set by hand.
      </p>
      <div className="fields">
        <label>
          Search trip files
          <input
            type="search"
            value={filter.query}
            onChange={(e) => setFilter({...filter, query: e.target.value})}
          />
        </label>
        <label>
          Trip status
          <select
            value={filter.status}
            onChange={(e) =>
              setFilter({...filter, status: e.target.value as TripFileFilter['status']})
            }
          >
            <option value="all">All</option>
            {tripStatuses.map((s) => (
              <option key={s} value={s}>
                {tripStatusLabel[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Trip customer
          <select
            value={filter.customerId}
            onChange={(e) => setFilter({...filter, customerId: e.target.value})}
          >
            <option value="">All customers</option>
            {t.customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        {rows.length} {rows.length === 1 ? 'trip file' : 'trip files'}
      </p>
      <Table
        heads={['Trip', 'Customer', 'Dates', 'Status', 'Bookings', 'Outstanding']}
        rows={rows.map((f) => [
          <a key="t" href={routeHash({module: 'trips', entityId: f.trip.id, panel: 'overview'})}>
            {f.trip.destination}
          </a>,
          f.customerName,
          `${f.trip.start} → ${f.trip.end}`,
          <span key="s">
            <strong>{tripStatusLabel[f.status]}</strong>
            <br />
            <small>{f.reason}</small>
          </span>,
          f.bookings,
          f.bookings ? money(f.outstandingCents) : '—',
        ])}
      />
    </section>
  );
}
