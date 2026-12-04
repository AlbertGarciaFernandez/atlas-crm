import {useState} from 'react';
import {localDate} from '../src/dates.ts';
import {runTripTool, type TripAction, type TripAnswer} from '../src/trip-copilot.ts';
import {routeHash} from './app/route.ts';
import {supplierCategories} from '../src/demo-model.ts';
import {seedLeads} from '../src/sales.ts';
import {SuggestedActions} from './suggested-actions.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';
const actions: [TripAction, string][] = [
  ['review', 'Review next actions'],
  ['suppliers', 'Find candidate suppliers'],
  ['quote-check', 'Review current proposals'],
  ['guide-check', 'Check traveler pack readiness'],
  ['message', 'Prepare follow-up message'],
  ['explain', 'Explain why, with evidence'],
];
export function TripCopilot({state, tripId}: {state: AppWorkspace; tripId: string}) {
  const travel = travelOf(state),
    [action, setAction] = useState<TripAction>('review'),
    [category, setCategory] = useState(''),
    [query, setQuery] = useState(''),
    [brand, setBrand] = useState(''),
    [product, setProduct] = useState(''),
    [date, setDate] = useState(localDate()),
    [result, setResult] = useState<TripAnswer | null>(null),
    [error, setError] = useState('');
  const categories = [...new Set(state.suppliers.flatMap((s) => supplierCategories(s)))].sort();
  const clear = () => {
    setResult(null);
    setError('');
  };
  return (
    <>
      <SuggestedActions state={state} tripId={tripId} />
      <section className="panel">
        <h2>Contextual Atlas Copilot</h2>
        <p>
          Answers about this travel file, built from its records. It changes nothing; each result
          shows the data as it was when you asked.
        </p>
        <div className="fields">
          <label>
            Contextual action
            <select
              aria-label="Contextual action"
              value={action}
              onChange={(e) => {
                setAction(e.target.value as TripAction);
                clear();
              }}
            >
              {actions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Copilot reference date
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                clear();
              }}
            />
          </label>
          {action === 'suppliers' && (
            <>
              <label>
                Candidate category
                <select
                  aria-label="Candidate category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    clear();
                  }}
                >
                  <option value="">All</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Candidate query
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    clear();
                  }}
                />
              </label>
              <label>
                Exact agreement brand
                <input
                  value={brand}
                  onChange={(e) => {
                    setBrand(e.target.value);
                    clear();
                  }}
                />
              </label>
              <label>
                Exact agreement product
                <input
                  value={product}
                  onChange={(e) => {
                    setProduct(e.target.value);
                    clear();
                  }}
                />
              </label>
            </>
          )}
          <button
            onClick={() => {
              clear();
              try {
                setResult(
                  runTripTool(
                    {
                      travel,
                      workspace: state,
                      leads: state.leads ?? seedLeads(travel),
                      proposals: state.proposals ?? [],
                      tasks: state.tasks ?? [],
                      services: state.services ?? [],
                      guide: state.guideEntries ?? [],
                      documents: state.tripDocuments ?? [],
                    },
                    {tool: action, tripId, input: {today: date, category, query, brand, product}},
                  ).answer,
                );
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Tool failed.');
              }
            }}
          >
            Run contextual tool
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {result && (
          <div aria-live="polite">
            <h3>{result.title}</h3>
            <p className="pre-wrap">{result.description}</p>
            {result.columns.length > 0 && (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {result.columns.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((r, i) => (
                      <tr key={i}>
                        {r.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                    {!result.rows.length && (
                      <tr>
                        <td colSpan={result.columns.length}>No matching records.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            {result.sources && result.sources.length > 0 && (
              <ul className="candidate-context" aria-label="Evidence">
                {result.sources.map((x) => (
                  <li key={x.kind + x.id}>
                    <strong>{x.label}</strong>
                    <span>{x.why}</span>
                    <a href={routeHash({module: 'trips', entityId: tripId, panel: x.panel})}>
                      Open evidence
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <small>Source: {result.source} · Changes made: 0</small>
            {action === 'message' && (
              <div>
                <label>
                  Prepared message
                  <textarea readOnly rows={7} value={result.description} />
                </label>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}
