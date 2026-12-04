import {createQuote, linkQuote} from '../src/application/quotes.ts';
import {Panel, Heading as SharedHeading, Field} from './ui/layout.tsx';
import {Table} from './ui/table.tsx';
import {QuoteLeadPicker, leadChoice, leadChoiceFrom} from './quote-lead.tsx';
import {applyDocumentConfirmation} from '../src/document-confirmation.ts';
import {needsReview} from '../src/services.ts';
import {extractPdfText} from './pdf-intake.ts';
import {useState, useRef, type FormEvent} from 'react';
import {exampleQuote, auditWorkflow} from '../src/demo-model.ts';
import {
  inspectDocument,
  reviewedActivity,
  approveProposal,
  proposalText,
  euroCents,
} from '../src/documents.ts';
import {addItem, paymentReminders} from '../src/travel.ts';
import {
  commercialWorkflow,
  applyCommercial,
  validateRule,
  runReminderRule,
  type Brief,
  type Review,
  type Quote,
} from '../src/commercial.ts';
import type {Trace} from '../src/workflow.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
export type CommercialPage =
  | 'documents'
  | 'proposals'
  | 'pricing'
  | 'commercial'
  | 'rules'
  | 'automation'
  | 'reminders';
type Change = (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
type Props = {state: AppWorkspace; change: Change; notice: (m: string) => void};
const sample = 'Activity: Example park visit\nDate: 2027-04-04\nTotal EUR: 120.50';
const money = (n: number | string | bigint | null) =>
  n === null
    ? 'Unknown'
    : new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(Number(n) / 100);
const error = (e: unknown) => (e instanceof Error ? e.message : 'Operation failed.');
const read = (form: HTMLFormElement) => {
  const f = new FormData(form);
  return (k: string) => String(f.get(k) ?? '');
};
const Heading = (p: {title: string; description: string}) => (
  <SharedHeading eyebrow="ATLAS · COMMERCIAL INTELLIGENCE" {...p} />
);
function Choice({
  name,
  label,
  options,
}: {
  name: string;
  label: string;
  options: {id: string; label: string}[];
}) {
  return (
    <label>
      {label}
      <select aria-label={label} name={name} defaultValue="" required>
        <option value="">Select…</option>
        {options.map((x) => (
          <option key={x.id} value={x.id}>
            {x.label}
          </option>
        ))}
      </select>
    </label>
  );
}
function Trips({state}: {state: AppWorkspace}) {
  return (
    <Choice
      name="trip"
      label="Trip"
      options={travelOf(state).trips.map((t) => ({
        id: t.id,
        label: t.destination + ' · ' + t.start,
      }))}
    />
  );
}
function TraceView({trace}: {trace: Trace[]}) {
  return (
    <Table
      heads={['Step', 'Status', 'Duration (ms)']}
      rows={trace.map((t) => [t.step, t.status, t.durationMs.toFixed(2)])}
    />
  );
}
function Quotes({state, withSuppliers = false}: {state: AppWorkspace; withSuppliers?: boolean}) {
  return (
    <div className="quote-grid">
      {[1, 2].map((n) => (
        <fieldset key={n}>
          <legend>Quote {n}</legend>
          {withSuppliers && (
            <Choice
              name={'supplier' + n}
              label={'Supplier ' + n}
              options={state.suppliers
                .filter((s) => s.kind === 'supplier')
                .map((s) => ({id: s.id, label: s.name}))}
            />
          )}
          <Field name={'price' + n} label={'Total EUR ' + n} value={n === 1 ? '120' : '110'} />
          <Field
            name={'base' + n}
            label={'Commissionable EUR ' + n}
            value={n === 1 ? '100' : '90'}
          />
          <Field
            name={'gross' + n}
            label={'Example gross % ' + n + ' (optional)'}
            value={n === 1 ? '10' : ''}
            required={false}
          />
          <Field name={'share' + n} label={'Example share % ' + n} value="80" />
        </fieldset>
      ))}
    </div>
  );
}
function getQuotes(get: (k: string) => string): Quote[] {
  return [1, 2].map((n) => ({
    supplierId: get('supplier' + n),
    price: get('price' + n),
    base: get('base' + n),
    gross: get('gross' + n),
    share: get('share' + n),
  }));
}
function Documents({state, change, notice}: Props) {
  const [source, setSource] = useState(sample),
    [result, setResult] = useState<ReturnType<typeof inspectDocument> | null>(null),
    [approved, setApproved] = useState(false),
    [confirmationApproved, setConfirmationApproved] = useState(false),
    [busy, setBusy] = useState(false),
    [fileBusy, setFileBusy] = useState(false);
  function invalidate() {
    setResult(null);
    setApproved(false);
    setConfirmationApproved(false);
  }
  async function apply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!result?.title.value || !result.date.value) return;
    const get = read(e.currentTarget);
    setBusy(true);
    try {
      const item = reviewedActivity(source, {
        title: result.title.value,
        date: result.date.value,
        approved,
      });
      if (
        await change((s) => ({
          ...s,
          travel: addItem(travelOf(s), crypto.randomUUID(), get('trip'), item.date, item.title),
        }))
      ) {
        invalidate();
        setSource('');
        notice('Planned activity added. No booking was confirmed.');
      }
    } catch (e) {
      notice(error(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="Document intelligence"
        description="Inspect labeled English or Spanish text with literal source evidence. Extract digital PDF text locally or paste labeled English/Spanish text. No OCR or model calls."
      />
      <Panel title="Document intake">
        <label>
          Local text document
          <input
            type="file"
            accept=".txt,text/plain"
            disabled={busy || fileBusy}
            onChange={async (e) => {
              const input = e.currentTarget,
                file = input.files?.[0];
              if (!file) return;
              setFileBusy(true);
              invalidate();
              try {
                if (!file.name.toLowerCase().endsWith('.txt') || file.size > 80000)
                  throw Error('Choose a UTF-8 .txt file up to 80 KB.');
                const text = await file.text();
                if (text.length > 20000 || text.includes(String.fromCharCode(0)))
                  throw Error('Text exceeds 20,000 characters or contains unsupported data.');
                setSource(text);
                notice('Text loaded locally. Review and inspect before applying.');
              } catch (e) {
                notice(error(e));
              } finally {
                input.value = '';
                setFileBusy(false);
              }
            }}
          />
        </label>
        <label>
          Digital PDF document
          <input
            type="file"
            accept=".pdf,application/pdf"
            disabled={busy || fileBusy}
            onChange={async (e) => {
              const input = e.currentTarget,
                file = input.files?.[0];
              if (!file) return;
              setFileBusy(true);
              invalidate();
              try {
                const text = await extractPdfText(file);
                setSource(text);
                notice(
                  'PDF text extracted locally. Review page markers and inspect before applying.',
                );
              } catch (e) {
                notice(error(e));
              } finally {
                input.value = '';
                setFileBusy(false);
              }
            }}
          />
        </label>
        <p className="small-note">
          Digital PDFs only: 5 MB, 30 pages and 20,000 characters. Complex layouts may need manual
          correction. Scanned documents require OCR. Use fictional documents.
        </p>
        <label>
          Document text
          <textarea
            aria-label="Document text"
            rows={7}
            maxLength={20000}
            value={source}
            disabled={busy || fileBusy}
            onChange={(e) => {
              setSource(e.target.value);
              invalidate();
            }}
          />
        </label>
        <div className="actions">
          <button
            disabled={busy || fileBusy}
            onClick={() => {
              invalidate();
              try {
                setResult(inspectDocument(source));
              } catch (e) {
                notice(error(e));
              }
            }}
          >
            Inspect document
          </button>
          <button
            className="secondary"
            disabled={busy || fileBusy}
            onClick={() => {
              setSource(sample);
              invalidate();
            }}
          >
            Load example
          </button>
        </div>
      </Panel>
      {result && (
        <Panel title="Extracted evidence">
          <Table
            heads={['Field', 'Result', 'Literal evidence']}
            rows={Object.entries(result).map(([k, f]) => [
              k,
              f.value ?? f.issue,
              f.evidence.map((v) => 'Line ' + v.line + ': ' + v.excerpt).join(' · ') || 'None',
            ])}
          />
          {result.title.value && result.date.value ? (
            <form className="fields" onSubmit={apply}>
              <Trips state={state} />
              <label className="check">
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                />
                I reviewed the source and date
              </label>
              <button disabled={busy || !approved}>Add planned activity</button>
            </form>
          ) : (
            <p>Title and date must be unambiguous.</p>
          )}
          {result.reference.value && result.title.value && result.date.value && (
            <form
              className="fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                setBusy(true);
                try {
                  if (
                    await change((s) => ({
                      ...s,
                      services: applyDocumentConfirmation(s.services ?? [], travelOf(s), {
                        text: source,
                        serviceId: String(f.get('service')),
                        reviewed: confirmationApproved,
                        reviewedAt: new Date().toISOString(),
                      }),
                    }))
                  ) {
                    invalidate();
                    setSource('');
                    notice(
                      'Reviewed local service confirmation recorded. No supplier request was sent.',
                    );
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Reserved service
                <select
                  aria-label="Reserved service"
                  name="service"
                  required
                  defaultValue=""
                  onChange={() => setConfirmationApproved(false)}
                >
                  <option value="">Select…</option>
                  {(state.services ?? [])
                    .filter((s) => (s.status === 'reserved' || needsReview(s)) && s.bookingId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {travelOf(state).trips.find((t) => t.id === s.tripId)?.destination} ·{' '}
                        {s.title} · {s.date}
                        {needsReview(s) ? ' · needs new review' : ''}
                      </option>
                    ))}
                </select>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={confirmationApproved}
                  onChange={(e) => setConfirmationApproved(e.target.checked)}
                />
                I checked the reviewed text against the source document and selected service
              </label>
              <button disabled={busy || !confirmationApproved}>
                Record reviewed service confirmation
              </button>
            </form>
          )}
        </Panel>
      )}
    </>
  );
}
function Proposals({state, change, notice}: Props) {
  const [preview, setPreview] = useState(''),
    [busy, setBusy] = useState(false),
    [draftTrip, setDraftTrip] = useState('');
  const rows = state.proposals ?? [],
    travel = travelOf(state);
  async function draft(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      get = read(form),
      choice = leadChoiceFrom(new FormData(form));
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          ...createQuote(
            s,
            travelOf(s),
            {
              kind: 'quick',
              id: crypto.randomUUID(),
              tripId: get('trip'),
              title: get('title'),
              amount: get('amount'),
            },
            choice,
          ),
        }))
      ) {
        form.reset();
        setDraftTrip('');
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="Proposals"
        description="Draft and internally approve example EUR quotes. No customer acceptance or external booking."
      />
      <Panel title="Create proposal">
        <form
          className="fields"
          onSubmit={draft}
          onChange={(e) => {
            const t = e.target as unknown as HTMLSelectElement;
            if (t.name === 'trip') setDraftTrip(t.value);
          }}
        >
          <Trips state={state} />
          <Field name="title" label="Description" />
          <Field name="amount" label="Total EUR" />
          <QuoteLeadPicker key={draftTrip} state={state} tripId={draftTrip} />
          <button disabled={busy}>Create draft</button>
        </form>
      </Panel>
      <Panel title="Proposal register">
        <Table
          heads={['Trip', 'Description', 'Total', 'Status', 'Action']}
          rows={rows.map((p) => [
            travel.trips.find((t) => t.id === p.tripId)?.destination ?? 'Unknown',
            p.title,
            money(p.amountCents),
            p.supersededBy ? 'superseded' : p.status,
            p.supersededBy ? (
              'Archived version'
            ) : p.status === 'draft' ? (
              <button
                disabled={busy}
                onClick={async () => {
                  if (!confirm('Approve this proposal internally?')) return;
                  setBusy(true);
                  try {
                    await change((s) => ({
                      ...s,
                      proposals: approveProposal(s.proposals ?? [], p.id),
                    }));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Approve
              </button>
            ) : (
              <button
                className="secondary"
                onClick={() => {
                  const t = travel.trips.find((x) => x.id === p.tripId);
                  if (t) setPreview(proposalText(p, t.destination));
                  else notice('Trip not found.');
                }}
              >
                Preview text
              </button>
            ),
          ])}
        />
        {preview && (
          <div className="proposal-preview">
            <label>
              Approved text (copy manually)
              <textarea rows={7} readOnly value={preview} />
            </label>
            <div className="proposal-print">
              <p className="eyebrow">ATLAS · TRAVEL PROPOSAL</p>
              <pre>{preview}</pre>
            </div>
            <div className="actions">
              <button className="secondary" onClick={() => window.print()}>
                Print proposal / save PDF
              </button>
              <button className="secondary" onClick={() => setPreview('')}>
                Close preview
              </button>
            </div>
          </div>
        )}
      </Panel>
    </>
  );
}
function Pricing({state, notice}: Props) {
  const [result, setResult] = useState<ReturnType<typeof exampleQuote>[] | null>(null);
  return (
    <>
      <Heading
        title="Pricing & commissions"
        description="Compare manual EUR scenarios; no live inventory or verified commercial terms."
      />
      <Panel title="Quote comparison">
        <form
          onChange={() => setResult(null)}
          onSubmit={(e) => {
            e.preventDefault();
            try {
              setResult(
                getQuotes(read(e.currentTarget)).map((q) =>
                  exampleQuote(q.price, q.base, q.gross, q.share),
                ),
              );
            } catch (e) {
              setResult(null);
              notice(error(e));
            }
          }}
        >
          <Quotes state={state} />
          <button>Calculate comparison</button>
        </form>
        {result && (
          <>
            <Table
              heads={['Quote', 'Customer price', 'Gross', 'Atlas net']}
              rows={result.map((r, i) => [
                i + 1,
                money(r.priceCents),
                money(r.grossCents),
                money(r.netCents),
              ])}
            />
            <p>
              Lowest customer price:{' '}
              {result[0].priceCents === result[1].priceCents
                ? 'Tie'
                : result[0].priceCents < result[1].priceCents
                  ? 'Quote 1'
                  : 'Quote 2'}
              .{' '}
              {result.some((r) => r.netCents === null)
                ? 'Commission comparison incomplete.'
                : 'Customer suitability is not determined by commission.'}
            </p>
          </>
        )}
      </Panel>
    </>
  );
}
function Commercial({state, change, notice}: Props) {
  const [review, setReview] = useState<{
      brief: Brief;
      result: Review;
      trace: Trace[];
      id: string;
    } | null>(null),
    [trace, setTrace] = useState<Trace[]>([]),
    [approved, setApproved] = useState(false),
    [busy, setBusy] = useState(false),
    [quoteLead, setQuoteLead] = useState('');
  const generation = useRef(0);
  function invalidate() {
    generation.current++;
    setReview(null);
    setTrace([]);
    setApproved(false);
    setQuoteLead('');
  }
  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    invalidate();
    const token = generation.current,
      get = read(e.currentTarget);
    setBusy(true);
    try {
      const quotes = getQuotes(get);
      const brief: Brief = {
        tripId: get('trip'),
        document: get('document'),
        quotes,
        selectedSupplierId: quotes[Number(get('selected')) - 1].supplierId,
      };
      const r = await commercialWorkflow(state, travelOf(state), brief);
      if (token !== generation.current) return;
      setTrace(r.trace);
      if (r.status === 'completed' && r.state.review)
        setReview({brief, result: r.state.review, trace: r.trace, id: crypto.randomUUID()});
      else notice('Review blocked. Check source, trip dates and two distinct supplier quotes.');
    } catch (e) {
      notice(error(e));
    } finally {
      setBusy(false);
    }
  }
  async function apply() {
    if (!review || !approved) return;
    setBusy(true);
    try {
      if (
        await change((s) => {
          const next = applyCommercial(
            s,
            travelOf(s),
            s.proposals ?? [],
            review.brief,
            review.result,
            true,
            review.id,
          );
          const linked = linkQuote(
            {...s, proposals: next.proposals},
            next.travel,
            review.result.tripId,
            review.id,
            leadChoice(quoteLead),
          );
          return {
            ...linked,
            travel: next.travel,
            commercialLinks: [...(s.commercialLinks ?? []), ...next.commercialLinks],
          };
        })
      ) {
        invalidate();
        notice('Draft and planned activity saved. Nothing booked or sent.');
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        title="Commercial workflow"
        description="Deterministic orchestration across document evidence, suppliers, pricing and itinerary. Human review is required."
      />
      <Panel title="Prepare review">
        <form onChange={invalidate} onSubmit={run}>
          <fieldset disabled={busy}>
            <Trips state={state} />
            <label>
              Document text
              <textarea
                aria-label="Document text"
                name="document"
                defaultValue={sample}
                rows={4}
                maxLength={20000}
                required
              />
            </label>
            <Quotes state={state} withSuppliers />
            <label>
              Choose option for review
              <select aria-label="Choose option for review" name="selected">
                <option value="1">Quote 1</option>
                <option value="2">Quote 2</option>
              </select>
            </label>
            <div className="actions">
              <button disabled={busy}>Run workflow</button>
            </div>
          </fieldset>
        </form>
      </Panel>
      {trace.length > 0 && (
        <Panel title="Execution trace">
          <p>Model calls: 0 · Deterministic execution</p>
          <TraceView trace={trace} />
        </Panel>
      )}
      {review && (
        <Panel title="Review required">
          <p>
            {review.result.title} · {review.result.date} · source lines{' '}
            {review.result.evidence.titleLine}, {review.result.evidence.dateLine}
          </p>
          <Table
            heads={['Supplier', 'Price', 'Gross', 'Net']}
            rows={review.result.options.map((o) => [
              o.name,
              money(o.priceCents),
              money(o.grossCents),
              money(o.netCents),
            ])}
          />
          <p>Selected: {review.result.selected.name}</p>
          <ul>
            {review.result.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
          <label className="check">
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => setApproved(e.target.checked)}
            />
            I reviewed the document, quote and supplier warnings.
          </label>
          <QuoteLeadPicker
            state={state}
            tripId={review.result.tripId}
            value={quoteLead}
            onChange={setQuoteLead}
          />
          <button disabled={!approved || busy} onClick={apply}>
            Create draft and planned activity
          </button>
        </Panel>
      )}
      <Panel title="Linked draft history">
        <Table
          heads={['Proposal', 'Supplier snapshot', 'Price', 'Example net commission']}
          rows={(state.commercialLinks ?? []).map((l) => [
            (state.proposals ?? []).find((p) => p.id === l.proposalId)?.title ?? l.proposalId,
            l.supplierName,
            money(l.priceCents),
            money(l.netCents),
          ])}
        />
      </Panel>
    </>
  );
}
function Rules({state, change, notice}: Props) {
  const [busy, setBusy] = useState(false),
    [editing, setEditing] = useState<string | null>(null),
    [selection, setSelection] = useState('');
  const rules = state.rules ?? [],
    history = state.ruleHistory ?? [],
    edit = rules.find((r) => r.id === editing),
    selected = rules.find((r) => r.id === selection) ?? rules.find((r) => r.enabled);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const get = read(e.currentTarget);
    setBusy(true);
    try {
      const r = validateRule({
        id: edit?.id ?? crypto.randomUUID(),
        name: get('name'),
        days: Number(get('days')),
        minCents: euroCents(get('minimum')),
        enabled: edit?.enabled ?? true,
      });
      if (
        await change((s) => {
          const current = s.rules ?? [];
          if (edit && !current.some((x) => x.id === edit.id)) throw Error('Rule no longer exists.');
          return {
            ...s,
            rules: edit ? current.map((x) => (x.id === r.id ? r : x)) : [...current, r],
          };
        })
      ) {
        setEditing(null);
        setSelection(r.id);
        notice('Rule saved.');
      }
    } catch (e) {
      notice(error(e));
    } finally {
      setBusy(false);
    }
  }
  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const get = read(e.currentTarget);
    setBusy(true);
    try {
      const rule = rules.find((r) => r.id === get('rule'));
      if (!rule) throw Error('Select a rule.');
      const result = await runReminderRule(travelOf(state), rule, get('date'), crypto.randomUUID());
      if (
        await change((s) => ({
          ...s,
          ruleHistory: [result.history, ...(s.ruleHistory ?? [])].slice(0, 100),
        }))
      )
        notice(
          result.history.status === 'completed'
            ? result.history.matches + ' candidate(s). No messages sent.'
            : 'Simulation failed.',
        );
    } catch (e) {
      notice(error(e));
    } finally {
      setBusy(false);
    }
  }
  const nodes = [
    ['Trigger', 'Manual execution'],
    ['Condition', 'Departure within ' + (selected?.days ?? 30) + ' days'],
    ['Condition', 'Outstanding at least ' + money(selected?.minCents ?? 100)],
    ['Action', 'Preview reminder candidates'],
    ['History', 'Save execution summary and trace'],
  ];
  return (
    <>
      <Heading
        title="Automation builder"
        description="Configure and visualize manual dry runs. No scheduled jobs or outbound messages."
      />
      <Panel title={edit ? 'Edit reminder rule' : 'Create reminder rule'}>
        <form key={edit?.id ?? 'new'} className="fields" onSubmit={save}>
          <Field name="name" label="Rule name" value={edit?.name ?? 'Upcoming payment check'} />
          <Field
            name="days"
            label="Departure within days"
            value={String(edit?.days ?? 30)}
            type="number"
          />
          <Field
            name="minimum"
            label="Minimum outstanding EUR"
            value={edit ? (edit.minCents / 100).toFixed(2) : '1'}
          />
          <button disabled={busy}>Save rule</button>
          {edit && (
            <button type="button" className="secondary" onClick={() => setEditing(null)}>
              Cancel edit
            </button>
          )}
        </form>
      </Panel>
      <Panel title="Saved rules">
        <Table
          heads={['Name', 'Days', 'Minimum', 'Status', 'Action']}
          rows={rules.map((r) => [
            r.name,
            r.days,
            money(r.minCents),
            r.enabled ? 'Enabled' : 'Disabled',
            <div className="rule-actions">
              <button className="secondary" disabled={busy} onClick={() => setEditing(r.id)}>
                Edit
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() =>
                  void change((s) => ({
                    ...s,
                    rules: (s.rules ?? []).map((x) =>
                      x.id === r.id ? validateRule({...x, enabled: !x.enabled}) : x,
                    ),
                  }))
                }
              >
                {r.enabled ? 'Disable' : 'Enable'}
              </button>
            </div>,
          ])}
        />
        <form className="fields" onSubmit={run}>
          <label>
            Rule
            <select
              aria-label="Rule"
              name="rule"
              required
              value={selected?.enabled ? selected.id : ''}
              onChange={(e) => setSelection(e.target.value)}
            >
              <option value="">Select…</option>
              {rules
                .filter((r) => r.enabled)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </label>
          <Field name="date" label="Reference date" value="2027-03-15" type="date" />
          <button disabled={busy || !selected?.enabled}>Run simulation</button>
        </form>
      </Panel>
      <Panel title="Workflow preview">
        <p>
          {selected
            ? 'Rule: ' + selected.name + (selected.enabled ? ' · Enabled' : ' · Disabled')
            : 'Illustrative default. Save a rule to run it.'}
        </p>
        <ol className="flow-preview">
          {nodes.map(([type, label], i) => (
            <li key={i}>
              <span className="flow-number">{i + 1}</span>
              <div>
                <small>{type}</small>
                <strong>{label}</strong>
              </div>
            </li>
          ))}
        </ol>
        <p>Deterministic conditions. No emails, payments or bookings are executed.</p>
      </Panel>
      <Panel title="Execution history">
        <Table
          heads={['Reference date', 'Rule', 'Status', 'Matches', 'Trace']}
          rows={history.map((r) => [
            r.date,
            rules.find((x) => x.id === r.ruleId)?.name ?? r.ruleId,
            r.status,
            r.matches,
            r.trace.map((t) => t.step + ': ' + t.status).join(' · '),
          ])}
        />
      </Panel>
    </>
  );
}
function Audit({state, notice}: Props) {
  const [r, setR] = useState<Awaited<ReturnType<typeof auditWorkflow>> | null>(null),
    [busy, setBusy] = useState(false);
  return (
    <>
      <Heading
        title="Workflow engine"
        description="Inspect deterministic supplier quality checks and execution traces."
      />
      <Panel title="Supplier data audit">
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              setR(await auditWorkflow(state));
            } catch (e) {
              notice(error(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          Run audit
        </button>
        {r && (
          <>
            <p>
              Execution: {r.status} · Model calls: {r.modelCalls}
            </p>
            <Table
              heads={['Finding', 'Records']}
              rows={r.state.findings.map((f) => [f.title, f.count])}
            />
            <TraceView trace={r.trace} />
          </>
        )}
      </Panel>
    </>
  );
}
function Reminders({state, notice}: Props) {
  const [rows, setRows] = useState<ReturnType<typeof paymentReminders> | null>(null);
  return (
    <>
      <Heading
        title="Payment reminders"
        description="Preview trips with outstanding balances within a departure window."
      />
      <Panel title="Run dry run">
        <form
          className="fields"
          onChange={() => setRows(null)}
          onSubmit={(e) => {
            e.preventDefault();
            const g = read(e.currentTarget);
            try {
              setRows(paymentReminders(travelOf(state), g('date'), Number(g('days'))));
            } catch (e) {
              notice(error(e));
            }
          }}
        >
          <Field name="date" label="Reference date" type="date" value="2027-03-15" />
          <Field name="days" label="Days ahead" type="number" value="30" />
          <button>Preview reminders</button>
        </form>
        {rows && (
          <>
            <p>{rows.length} candidate(s). No messages sent.</p>
            <Table
              heads={['Trip', 'Departure', 'Outstanding']}
              rows={rows.map((x) => [x.destination, x.start, money(x.outstanding)])}
            />
          </>
        )}
      </Panel>
    </>
  );
}
export function CommercialPages({page, ...props}: Props & {page: CommercialPage}) {
  switch (page) {
    case 'documents':
      return <Documents {...props} />;
    case 'proposals':
      return <Proposals {...props} />;
    case 'pricing':
      return <Pricing {...props} />;
    case 'commercial':
      return <Commercial {...props} />;
    case 'rules':
      return <Rules {...props} />;
    case 'automation':
      return <Audit {...props} />;
    case 'reminders':
      return <Reminders {...props} />;
  }
}
