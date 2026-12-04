import {useState} from 'react';
import type {Supplier} from '../src/demo-model.ts';
import {commissionSummary} from '../src/supplier-commission.ts';
import {findSuppliersFor, QUOTE_SUPPLIER_KEY} from '../src/supplier-finder.ts';
import {routeHash} from './app/route.ts';
import {Panel} from './ui/layout.tsx';

export function SupplierFinder({
  suppliers,
  open,
}: {
  suppliers: Supplier[];
  open: (id: string) => void;
}) {
  const [request, setRequest] = useState('');
  const matches = findSuppliersFor(suppliers, request);
  return (
    <Panel title="Who should we sell this with?" label="Supplier finder">
      <label>
        What is the customer asking for?
        <input
          value={request}
          placeholder="family cruise, Orlando parks, hotel in Japan…"
          onChange={(e) => setRequest(e.target.value)}
        />
      </label>
      <div className="actions">
        {['Cruise', 'Theme parks', 'Hotels', 'Tours', 'Transfers'].map((c) => (
          <button key={c} type="button" className="secondary" onClick={() => setRequest(c)}>
            {c}
          </button>
        ))}
      </div>
      {matches.length > 0 && (
        <ol className="overview-list">
          {matches.map(({supplier: s}, i) => (
            <li key={s.id}>
              <div>
                <strong>
                  {i + 1}. {s.name}
                </strong>
                <small>
                  {commissionSummary(s) || 'No commission recorded'} commission ·{' '}
                  {s.registration === 'registered' ? 'Registered' : 'Registration pending'} · Score{' '}
                  {s.score ?? '—'}
                </small>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="secondary"
                  aria-label={'View ' + s.name}
                  onClick={() => open(s.id)}
                >
                  View
                </button>
                <button
                  type="button"
                  aria-label={'Price with ' + s.name}
                  onClick={() => {
                    sessionStorage.setItem(QUOTE_SUPPLIER_KEY, s.id);
                    location.hash = routeHash({module: 'pricing'});
                  }}
                >
                  Price quote
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {request.trim() && !matches.length && (
        <p>No supplier record mentions that. Try a product or a destination.</p>
      )}
    </Panel>
  );
}
