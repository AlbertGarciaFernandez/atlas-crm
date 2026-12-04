import {useState, type FormEvent} from 'react';
import {
  parseCopilotQuestion,
  runCopilot,
  type CopilotRequest,
  type CopilotResult,
} from '../src/copilot.ts';
import {localDate} from '../src/dates.ts';
import {SuggestedActions} from './suggested-actions.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';
const tools = [
  ['supplier-search', 'Search suppliers'],
  ['supplier-audit', 'Audit supplier data'],
  ['payment-reminders', 'Preview payment reminders'],
  ['trip-summary', 'Summarize selected trip'],
] as const;
type Tool = (typeof tools)[number][0];
export function Copilot({state}: {state: AppWorkspace}) {
  const [tool, setTool] = useState<Tool>('supplier-search'),
    [result, setResult] = useState<CopilotResult | null>(null),
    [busy, setBusy] = useState(false),
    [question, setQuestion] = useState(''),
    [questionError, setQuestionError] = useState('');
  const travel = travelOf(state);
  async function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setQuestionError('');
    setResult(null);
    setBusy(true);
    try {
      const request = parseCopilotQuestion(question, travel);
      setResult(await runCopilot(state, travel, request));
    } catch (e) {
      setQuestionError(e instanceof Error ? e.message : 'Unsupported question.');
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      g = (k: string) => String(f.get(k) ?? '');
    let request: CopilotRequest;
    switch (tool) {
      case 'supplier-search':
        request = {tool, query: g('query')};
        break;
      case 'supplier-audit':
        request = {tool};
        break;
      case 'payment-reminders':
        request = {tool, date: g('date'), days: Number(g('days'))};
        break;
      case 'trip-summary':
        request = {tool, tripId: g('trip')};
        break;
    }
    setBusy(true);
    setResult(null);
    try {
      setResult(await runCopilot(state, travel, request));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="heading">
        <p>ATLAS · OPERATIONS CENTER</p>
        <h1 tabIndex={-1}>Atlas Copilot</h1>
        <div>
          Answers built from your own records. It reads only: nothing is changed and nothing leaves
          this workspace.
        </div>
      </div>
      <div className="metrics">
        <div className="metric-card">
          <span>Available tools</span>
          <strong>4</strong>
          <small>Built on your records</small>
        </div>
        <div className="metric-card">
          <span>Changes made</span>
          <strong>0</strong>
          <small>Copilot only reads your records</small>
        </div>
        <div className="metric-card">
          <span>Reminder rule runs</span>
          <strong>{state.ruleHistory?.length ?? 0}</strong>
          <small>From the Automation center</small>
        </div>
      </div>
      <SuggestedActions state={state} />
      <section className="panel">
        <h2>Ask Atlas</h2>
        <p>Ask in English or Spanish, following one of the supported question types.</p>
        <form onSubmit={ask}>
          <label>
            Your question
            <input
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value);
                setQuestionError('');
                setResult(null);
              }}
              maxLength={300}
              placeholder="Search suppliers: Virgin Voyages"
              disabled={busy}
              required
            />
          </label>
          <div className="actions">
            <button disabled={busy}>Ask Atlas</button>
          </div>
        </form>
        <div className="suggested-questions">
          {[
            'Search suppliers: Virgin Voyages',
            'Audit suppliers',
            'Payment reminders: ' + localDate() + ', 30 days',
            ...(travel.trips[0] ? ['Summarize trip: ' + travel.trips[0].destination] : []),
          ].map((q) => (
            <button
              key={q}
              className="secondary"
              disabled={busy}
              onClick={() => {
                setQuestion(q);
                setQuestionError('');
                setResult(null);
              }}
            >
              {q}
            </button>
          ))}
        </div>
        {questionError && <p role="alert">{questionError}</p>}
      </section>
      <section className="panel">
        <h2>Ask using a structured tool</h2>
        <form className="fields" onSubmit={submit} onChange={() => setResult(null)}>
          <fieldset disabled={busy}>
            <label>
              Tool
              <select
                aria-label="Tool"
                value={tool}
                onChange={(e) => {
                  setTool(e.target.value as Tool);
                  setResult(null);
                }}
              >
                {tools.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {tool === 'supplier-search' && (
              <label>
                Supplier query
                <input name="query" defaultValue="Virgin Voyages" maxLength={200} required />
              </label>
            )}
            {tool === 'payment-reminders' && (
              <>
                <label>
                  Reference date
                  <input name="date" type="date" defaultValue={localDate()} required />
                </label>
                <label>
                  Days ahead
                  <input name="days" type="number" min={0} max={365} defaultValue={30} required />
                </label>
              </>
            )}
            {tool === 'trip-summary' && (
              <label>
                Trip
                <select aria-label="Trip" name="trip" required defaultValue="">
                  <option value="">Select…</option>
                  {travel.trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.destination} · {t.start}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button disabled={busy}>{busy ? 'Running…' : 'Run tool'}</button>
          </fieldset>
        </form>
      </section>
      {result && (
        <section className="panel" aria-live="polite">
          <h2>Tool result</h2>
          <p className="small-note">Kept only while this screen is open.</p>
          {result.answer ? (
            <>
              <p>{result.answer.summary}</p>
              <small>Source: {result.answer.source}</small>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {result.answer.columns.map((c) => (
                        <th key={c} scope="col">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.answer.rows.map((r, i) => (
                      <tr key={i}>
                        {r.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p>Tool blocked. Check the selected input.</p>
          )}
          <h2>How this was answered</h2>
          <p>{result.status} · Changes made: 0</p>
          <ul>
            {result.trace.map((t) => (
              <li key={t.step}>
                {t.step}: {t.status} ({t.durationMs.toFixed(2)} ms)
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="panel">
        <h2>Recent automation history</h2>
        {(state.ruleHistory ?? []).slice(0, 10).map((r) => (
          <p key={r.id}>
            {r.date} · {state.rules?.find((x) => x.id === r.ruleId)?.name ?? r.ruleId} · {r.status}{' '}
            · {r.matches} matches
          </p>
        ))}
        {!state.ruleHistory?.length && <p>No saved rule executions yet.</p>}
      </section>
    </>
  );
}
