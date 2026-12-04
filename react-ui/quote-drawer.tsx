// MOD-04 · One quote in context: lines, terms, versions and comparison with another quote of the file.
// Editing, approval and booking stay in the travel file, so there is one set of rules.
import {useState} from 'react';
import {localDate} from '../src/dates.ts';
import {proposalText, type Proposal} from '../src/documents.ts';
import {compareQuotes, quoteState, quoteVersions} from '../src/proposal-compare.ts';
import {Drawer} from './ui/drawer.tsx';
import {Table} from './ui/table.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';

const money = (n: number | null) =>
  n === null
    ? '—'
    : new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);

export function QuoteDrawer({
  state,
  id,
  onClose,
  openTrip,
}: {
  state: AppWorkspace;
  id: string;
  onClose: () => void;
  openTrip?: (tripId: string) => void;
}) {
  const rows = state.proposals ?? [],
    travel = travelOf(state),
    [shown, setShown] = useState(id),
    [other, setOther] = useState('');
  const quote = rows.find((p) => p.id === shown);
  if (!quote) return null;
  const stateOf = (p: Proposal) => quoteState(rows, travel.bookings, p, localDate()),
    destination = travel.trips.find((t) => t.id === quote.tripId)?.destination ?? 'Unknown',
    against = rows.find((p) => p.id === other && p.id !== quote.id),
    comparison = against && compareQuotes(quote, against),
    versions = quoteVersions(rows, quote.id);
  return (
    <Drawer title={quote.title} onClose={onClose}>
      <p>
        {destination} · version {quote.revision ?? 1} · {stateOf(quote)} ·{' '}
        <strong>{money(quote.amountCents)}</strong>
        {quote.validUntil && ` · valid through ${quote.validUntil}`}
      </p>
      <Table
        heads={['Service', 'Quantity', 'Unit', 'Amount']}
        rows={(quote.lines ?? []).map((l) => [
          l.description,
          l.quantity,
          money(l.unitCents),
          money(l.quantity * l.unitCents),
        ])}
      />
      <p>Includes: {quote.inclusions || 'Not specified'}</p>
      <p>Excludes: {quote.exclusions || 'Not specified'}</p>
      <h3>Versions</h3>
      <ul>
        {versions.map((v) => (
          <li key={v.id}>
            <button
              type="button"
              className="link-button"
              aria-current={v.id === quote.id}
              onClick={() => setShown(v.id)}
            >
              Version {v.revision ?? 1}
            </button>{' '}
            {money(v.amountCents)} · {stateOf(v)}
          </li>
        ))}
      </ul>
      <label>
        Compare with
        <select value={other} onChange={(e) => setOther(e.target.value)}>
          <option value="">Choose a quote of this file…</option>
          {rows
            .filter((p) => p.tripId === quote.tripId && p.id !== quote.id)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} · v{p.revision ?? 1}
              </option>
            ))}
        </select>
      </label>
      {against && comparison && (
        <>
          <Table
            heads={['Service', 'This quote', 'Compared quote']}
            rows={comparison.lines.map((l) => [l.description, money(l.a), money(l.b)])}
          />
          <p>
            Compared quote total {money(against.amountCents)}: {money(comparison.difference)}{' '}
            difference.
          </p>
        </>
      )}
      {quote.status === 'approved' && !quote.supersededBy && (
        <label>
          Customer text (copy manually)
          <textarea readOnly rows={8} value={proposalText(quote, destination)} />
        </label>
      )}
      {openTrip && (
        <button type="button" onClick={() => openTrip(quote.tripId)}>
          Open travel file
        </button>
      )}
    </Drawer>
  );
}
