import {useState, type FormEvent} from 'react';
import {localDate} from '../src/dates.ts';
import {
  automationCandidates,
  applyAutomation,
  recordSimulation,
  reviewAutomation,
  rejectAutomation,
  type AutomationEntry,
  communicationTimeline,
  campaignAudience,
  createCampaignDraft,
  type Candidate,
} from '../src/agency-automation.ts';
import {seedLeads} from '../src/sales.ts';
import {Composer, CommunicationList} from './composer.tsx';
import {travelOf, type AppWorkspace} from './workspace.ts';
const today = () => localDate();
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
};
export function AgencyAutomation({state, change, embedded = false}: Props & {embedded?: boolean}) {
  const [date, setDate] = useState(today()),
    [days, setDays] = useState(7),
    [review, setReview] = useState<Candidate[] | null>(null),
    [selected, setSelected] = useState<string[]>([]),
    [rejectNote, setRejectNote] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const t = travelOf(state),
    history = state.automationHistory ?? [];
  const invalidate = () => {
    setReview(null);
    setSelected([]);
    setError('');
  };
  const stateOf = (key: string) => history.find((h) => h.key === key)?.state ?? 'simulated';
  const picked = () => (review ?? []).filter((r) => selected.includes(r.id));
  async function run(fn: (s: AppWorkspace) => AppWorkspace) {
    setBusy(true);
    setError('');
    try {
      if (await change(fn)) {
        setSelected([]);
        setRejectNote('');
      }
    } finally {
      setBusy(false);
    }
  }
  async function simulate() {
    invalidate();
    let rows: Candidate[];
    try {
      rows = automationCandidates(
        t,
        state.leads ?? seedLeads(t),
        state.services ?? [],
        state.tasks ?? [],
        date,
        days,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Preview failed.');
      return;
    }
    const when = new Date().toISOString();
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          automationHistory: recordSimulation(s.automationHistory ?? [], rows, when),
        }))
      )
        setReview(rows);
    } finally {
      setBusy(false);
    }
  }
  const open = (review ?? []).filter((r) => !['applied', 'rejected'].includes(stateOf(r.id)));
  return (
    <>
      {!embedded && (
        <div className="heading">
          <h1 tabIndex={-1}>Agency automation</h1>
          <p>
            Preview, review and apply local tasks for incoming inquiries, unpaid installments and
            unconfirmed services. No scheduled execution or outbound communication.
          </p>
        </div>
      )}
      <p className="small-note">
        Atlas looks for new inquiries without a reply, installments coming due and services still
        unconfirmed, and proposes a follow-up task for each. Nothing runs on its own: you preview,
        review and choose which tasks to record.
      </p>
      <section className="panel">
        <h2>Review automation candidates</h2>
        <div className="fields">
          <label>
            Preview date
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                invalidate();
              }}
            />
          </label>
          <label>
            Look ahead days
            <input
              type="number"
              min={0}
              max={90}
              value={days}
              onChange={(e) => {
                setDays(Number(e.target.value));
                invalidate();
              }}
            />
          </label>
          <button disabled={busy} onClick={() => void simulate()}>
            Preview agency actions
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {review && (
          <>
            <p>
              {open.length} open candidate(s). Choose which tasks to record; sources are checked
              again before saving.
            </p>
            {open.map((r) => (
              <label key={r.id} className="check">
                <input
                  type="checkbox"
                  checked={selected.includes(r.id)}
                  onChange={(e) =>
                    setSelected((s) =>
                      e.target.checked ? [...s, r.id] : s.filter((id) => id !== r.id),
                    )
                  }
                />
                {r.title} · {r.due} · {r.reason} ·{' '}
                {stateOf(r.id) === 'simulated' ? 'previewed' : stateOf(r.id)}
              </label>
            ))}
            <div className="actions">
              <button
                className="secondary"
                disabled={busy || !selected.length}
                onClick={() =>
                  void run((s) => ({
                    ...s,
                    automationHistory: reviewAutomation(
                      s.automationHistory ?? [],
                      selected,
                      new Date().toISOString(),
                    ),
                  }))
                }
              >
                Mark selected reviewed
              </button>
              <button
                disabled={busy || !selected.length || selected.length > 100}
                onClick={() =>
                  void run((s) => {
                    const r = applyAutomation(
                      travelOf(s),
                      s.leads ?? seedLeads(travelOf(s)),
                      s.services ?? [],
                      s.tasks ?? [],
                      s.automationHistory ?? [],
                      date,
                      days,
                      picked(),
                      new Date().toISOString(),
                    );
                    return {...s, tasks: r.tasks, automationHistory: r.history};
                  })
                }
              >
                Record selected tasks
              </button>
            </div>
            <div className="fields">
              <label>
                Rejection reason
                <input
                  value={rejectNote}
                  maxLength={500}
                  onChange={(e) => setRejectNote(e.target.value)}
                />
              </label>
              <button
                className="secondary"
                disabled={busy || !selected.length || !rejectNote.trim()}
                onClick={() =>
                  void run((s) => ({
                    ...s,
                    automationHistory: rejectAutomation(
                      s.automationHistory ?? [],
                      selected,
                      new Date().toISOString(),
                      rejectNote,
                    ),
                  }))
                }
              >
                Reject selected
              </button>
            </div>
          </>
        )}
      </section>
      <AutomationHistory history={history} />
    </>
  );
}
function AutomationHistory({history}: {history: AutomationEntry[]}) {
  return (
    <section className="panel" aria-label="Automation history">
      <h2>Automation history</h2>
      <p>
        External messages sent: 0. Every entry is a local task decision; nothing is scheduled or
        delivered.
      </p>
      {history.length ? (
        <ul className="candidate-context">
          {[...history].reverse().map((h) => (
            <li key={h.key} aria-label={'Automation ' + h.title}>
              <strong>{h.title}</strong>
              <span>
                {h.state}
                {h.noLongerApplies && !['applied', 'rejected'].includes(h.state)
                  ? ' · no longer applies since ' + h.noLongerApplies.slice(0, 10)
                  : ''}
              </span>
              <small>
                Previewed {h.simulatedAt.slice(0, 16).replace('T', ' ')}
                {h.reviewedAt ? ' · reviewed ' + h.reviewedAt.slice(0, 16).replace('T', ' ') : ''}
                {h.appliedAt ? ' · applied ' + h.appliedAt.slice(0, 16).replace('T', ' ') : ''}
                {h.rejectedAt ? ' · rejected ' + h.rejectedAt.slice(0, 16).replace('T', ' ') : ''}
              </small>
              {h.note && <span>Reason: {h.note}</span>}
              <small>
                {h.reason} · due {h.due}
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No previews recorded yet.</p>
      )}
    </section>
  );
}
export function CommunicationCenter({
  state,
  change,
  embedded = false,
}: Props & {embedded?: boolean}) {
  const t = travelOf(state),
    [q, setQ] = useState(''),
    [channel, setChannel] = useState('all');
  const rows = communicationTimeline(t, state.communications ?? [], q, channel);
  return (
    <>
      {!embedded && (
        <div className="heading">
          <h1 tabIndex={-1}>Communication center</h1>
          <p>
            Central history of contact with customers, shared with each customer file. Not a
            synchronized inbox and nothing is sent from here.
          </p>
        </div>
      )}
      <section className="panel">
        <h2>Record communication</h2>
        <Composer state={state} change={change} submitLabel="Record communication" />
      </section>
      <section className="panel">
        <h2>Communication history</h2>
        <div className="fields">
          <label>
            Search communications
            <input value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label>
            Channel filter
            <select
              aria-label="Channel filter"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
            >
              {['all', 'email', 'whatsapp', 'phone', 'note'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <CommunicationList state={state} change={change} rows={rows} showCustomer />
        {!rows.length && <p>No communications matching this view.</p>}
      </section>
    </>
  );
}
export function Campaigns({state, change, embedded = false}: Props & {embedded?: boolean}) {
  const t = travelOf(state),
    [language, setLanguage] = useState('all'),
    [selected, setSelected] = useState<string[]>([]),
    [busy, setBusy] = useState(false);
  const audience = campaignAudience(t, language),
    drafts = state.campaignDrafts ?? [];
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          campaignDrafts: createCampaignDraft(s.campaignDrafts ?? [], travelOf(s), {
            id: crypto.randomUUID(),
            title: String(f.get('title')),
            subject: String(f.get('subject')),
            body: String(f.get('body')),
            language,
            recipientIds: selected,
            createdAt: new Date().toISOString(),
          }),
        }))
      ) {
        form.reset();
        setSelected([]);
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!embedded && (
        <div className="heading">
          <h1 tabIndex={-1}>Campaign drafts</h1>
          <p>
            Prepare an audience from active customers with recorded newsletter consent and an email.
            No bulk delivery, contact export or marketing automation.
          </p>
        </div>
      )}
      <section className="panel">
        <h2>Saved campaign drafts</h2>
        {drafts.map((d) => {
          const eligible = new Set(campaignAudience(t, d.language).map((c) => c.id));
          return (
            <div className="reservation-record" key={d.id}>
              <h3>{d.title}</h3>
              <p>{d.subject}</p>
              <p>{d.body}</p>
              <small>
                {d.recipientIds.length} selected at drafting ·{' '}
                {d.recipientIds.filter((id) => eligible.has(id)).length} still eligible · Not sent
              </small>
            </div>
          );
        })}
        {!drafts.length && <p>No saved drafts.</p>}
      </section>
      <section className="panel">
        <h2>Prepare campaign</h2>
        <form onSubmit={save}>
          <label>
            Audience language
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                setSelected([]);
              }}
            >
              <option value="all">All</option>
              {[...new Set(t.customers.map((c) => c.profile?.language ?? 'es'))].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <p>
            {audience.length} locally eligible recipients. Verify consent independently before any
            real sending.
          </p>
          <div className="recipient-list" role="group" aria-label="Recipients">
            {audience.map((c) => (
              <label className="check" key={c.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(c.id)}
                  onChange={(e) =>
                    setSelected((s) =>
                      e.target.checked ? [...s, c.id] : s.filter((id) => id !== c.id),
                    )
                  }
                />
                {c.name} · {c.email}
              </label>
            ))}
          </div>
          <label>
            Campaign title
            <input name="title" required maxLength={180} />
          </label>
          <label>
            Subject
            <input name="subject" required maxLength={250} />
          </label>
          <label>
            Message
            <textarea name="body" required maxLength={4000} rows={6} />
          </label>
          <button disabled={busy || !selected.length}>Save campaign draft</button>
        </form>
      </section>
    </>
  );
}
