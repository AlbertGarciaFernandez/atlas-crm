import {useState, type FormEvent} from 'react';
import {localDate} from '../src/dates.ts';
import {
  createTask,
  completeTask,
  taskStatus,
  draftMessage,
  messageLinks,
  type Task,
  type MessageKind,
} from '../src/followup.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
  customerId?: string;
  tripId?: string;
  sourceId?: string;
};
const today = () => localDate();
export function Tasks({state, change, customerId, tripId, sourceId}: Props) {
  const t = travelOf(state),
    trip = t.trips.find((t) => t.id === tripId),
    scope = customerId ?? trip?.customerId;
  const [customer, setCustomer] = useState(scope ?? ''),
    [filter, setFilter] = useState('open'),
    [busy, setBusy] = useState(false);
  const rows = (state.tasks ?? []).filter(
    (r) => (!scope || r.customerId === scope) && (!tripId || r.tripId === tripId),
  );
  const visible = rows
    .filter(
      (r) =>
        r.id === sourceId ||
        filter === 'all' ||
        (filter === 'open' && !r.done) ||
        (filter === 'completed' && r.done) ||
        (filter === 'overdue' && taskStatus(r, today()) === 'overdue'),
    )
    .sort((a, b) => a.due.localeCompare(b.due));
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget,
      d = new FormData(f),
      g = (k: string) => String(d.get(k) ?? '');
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          tasks: createTask(s.tasks ?? [], travelOf(s), {
            id: crypto.randomUUID(),
            customerId: scope ?? customer,
            tripId: tripId ?? (g('trip') || null),
            title: g('title'),
            due: g('due'),
            priority: g('priority') as Task['priority'],
          }),
        }))
      )
        f.reset();
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!scope && (
        <div className="heading">
          <p>ATLAS · FOLLOW-UP</p>
          <h1 tabIndex={-1}>Tasks & follow-up</h1>
          <div>Manage next actions, due dates and customer follow-up. Local reminders only.</div>
        </div>
      )}
      <section className="panel">
        <h2>{scope ? 'Linked tasks' : 'Task center'}</h2>
        <form className="fields" onSubmit={save}>
          {!scope && (
            <label>
              Task customer
              <select
                aria-label="Task customer"
                value={customer}
                required
                onChange={(e) => setCustomer(e.target.value)}
              >
                <option value="">Select…</option>
                {t.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!tripId && (
            <label>
              Task trip (optional)
              <select key={scope ?? customer} aria-label="Task trip" name="trip">
                <option value="">Customer only</option>
                {t.trips
                  .filter((t) => t.customerId === (scope ?? customer))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.destination}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label>
            Task description
            <input name="title" required maxLength={180} />
          </label>
          <label>
            Task due date
            <input name="due" required type="date" defaultValue={today()} />
          </label>
          <label>
            Priority
            <select aria-label="Priority" name="priority">
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </label>
          <button disabled={busy}>Add task</button>
        </form>
        <div className="result-bar">
          <p>
            {rows.filter((r) => !r.done).length} open ·{' '}
            {rows.filter((r) => taskStatus(r, today()) === 'overdue').length} overdue
          </p>
          <label>
            Filter tasks
            <select
              aria-label="Filter tasks"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="open">Open</option>
              <option value="overdue">Overdue</option>
              <option value="completed">Completed</option>
              <option value="all">All</option>
            </select>
          </label>
        </div>
        {visible.map((r) => (
          <div className="customer-trip" key={r.id}>
            <div>
              <strong tabIndex={-1} data-route-source={'task/' + r.id}>
                {r.title}
              </strong>
              <small>
                {t.customers.find((c) => c.id === r.customerId)?.name} ·{' '}
                {t.trips.find((t) => t.id === r.tripId)?.destination ?? 'Customer task'} · {r.due} ·{' '}
                {r.priority} · {taskStatus(r, today())}
              </small>
            </div>
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                void change((s) => ({
                  ...s,
                  tasks: completeTask(s.tasks ?? [], r.id, !r.done, new Date().toISOString()),
                }))
              }
            >
              {r.done ? 'Reopen' : 'Complete'}
            </button>
          </div>
        ))}
        {!visible.length && <p>No tasks in this view.</p>}
      </section>
    </>
  );
}
export function Templates({state, customerId}: {state: AppWorkspace; customerId: string}) {
  const travel = travelOf(state),
    customer = travel.customers.find((c) => c.id === customerId),
    trips = travel.trips.filter((t) => t.customerId === customerId);
  const [tripId, setTripId] = useState(''),
    [kind, setKind] = useState<MessageKind>('follow-up'),
    [proposalId, setProposalId] = useState(''),
    [subject, setSubject] = useState(''),
    [body, setBody] = useState(''),
    [error, setError] = useState('');
  const proposals = (state.proposals ?? []).filter(
    (p) => p.tripId === tripId && p.status === 'approved' && !p.supersededBy,
  );
  if (!customer) return null;
  const links = messageLinks(customer, subject, body);
  function reset() {
    setSubject('');
    setBody('');
    setError('');
  }
  return (
    <section className="panel">
      <h2>Communication templates</h2>
      <p>
        Prepare a personalized message for this customer. Review the content and open your own
        messaging application. Nothing is sent or logged automatically. Use fictional contacts only
        in this demo.
      </p>
      <div className="fields">
        <label>
          Message trip
          <select
            aria-label="Message trip"
            value={tripId}
            onChange={(e) => {
              setTripId(e.target.value);
              setProposalId('');
              reset();
            }}
          >
            <option value="">Select…</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.destination}
              </option>
            ))}
          </select>
        </label>
        <label>
          Template
          <select
            aria-label="Template"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as MessageKind);
              reset();
            }}
          >
            <option value="follow-up">Trip follow-up</option>
            <option value="proposal">Approved proposal</option>
            <option value="payment">Outstanding balance</option>
          </select>
        </label>
        {kind === 'proposal' && (
          <label>
            Message proposal
            <select
              aria-label="Message proposal"
              value={proposalId}
              onChange={(e) => {
                setProposalId(e.target.value);
                reset();
              }}
            >
              <option value="">Select…</option>
              {proposals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          disabled={!tripId}
          onClick={() => {
            reset();
            try {
              const m = draftMessage(
                travel,
                customer,
                {kind, tripId, proposalId},
                state.proposals ?? [],
              );
              setSubject(m.subject);
              setBody(m.body);
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Cannot generate message.');
            }
          }}
        >
          Prepare message
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {body && (
        <>
          <label>
            Message subject
            <input value={subject} maxLength={250} onChange={(e) => setSubject(e.target.value)} />
          </label>
          <label>
            Message body
            <textarea
              rows={8}
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <div className="actions">
            {links.email && (
              <a className="button-link" href={links.email}>
                Open prepared email
              </a>
            )}
            {links.whatsapp && (
              <a
                className="button-link"
                href={links.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open prepared WhatsApp
              </a>
            )}
            <button
              className="secondary"
              onClick={() => {
                void navigator.clipboard
                  .writeText(subject + '\n\n' + body)
                  .catch(() =>
                    setError('Clipboard unavailable; select and copy the message manually.'),
                  );
              }}
            >
              Copy message
            </button>
          </div>
        </>
      )}
    </section>
  );
}
