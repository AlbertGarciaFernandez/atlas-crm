import {eurString} from '../src/sourcing.ts';
import {createQuote, linkQuote} from '../src/application/quotes.ts';
import {Panel, Heading as SharedHeading, Field} from './ui/layout.tsx';
import {Table} from './ui/table.tsx';
import {QuoteLeadPicker, leadChoice, leadChoiceFrom} from './quote-lead.tsx';
import {applyDocumentConfirmation} from '../src/document-confirmation.ts';
import {needsReview} from '../src/services.ts';
import {extractPdfText} from './pdf-intake.ts';
import {useState, useRef, useEffect, type FormEvent} from 'react';
import {findSuppliersFor, QUOTE_SUPPLIER_KEY} from '../src/supplier-finder.ts';
import {exampleQuote, auditWorkflow, type Supplier} from '../src/demo-model.ts';
import {
  commissionSummary,
  rankSuppliers,
  rateFigure,
  rateName,
  usableRates,
} from '../src/supplier-commission.ts';
import {
  inspectDocument,
  reviewedActivity,
  approveProposal,
  proposalText,
  euroCents,
} from '../src/documents.ts';
import {addItem} from '../src/travel.ts';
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
import {QuoteDrawer} from './quote-drawer.tsx';
import {quoteState} from '../src/proposal-compare.ts';
import {routeHash} from './app/route.ts';
import {RuleWizard, type RuleDraft} from './rule-wizard.tsx';
import {commissionRows} from '../src/commission-ledger.ts';
import {localDate} from '../src/dates.ts';
import {partnerSuppliers} from '../src/partners.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
export type CommercialPage = 'documents' | 'proposals' | 'pricing' | 'commercial';
type Change = (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
type Props = {state: AppWorkspace; change: Change; notice: (m: string) => void};
const sample = 'Activity: Park visit\nDate: 2027-04-04\nTotal EUR: 120.50';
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
  options: {id: string; label: string; group?: string}[];
}) {
  const groups = [...new Set(options.map((x) => x.group ?? ''))];
  const list = (items: typeof options) =>
    items.map((x) => (
      <option key={x.id} value={x.id}>
        {x.label}
      </option>
    ));
  return (
    <label>
      {label}
      <select aria-label={label} name={name} defaultValue="" required>
        <option value="">Select…</option>
        {groups.length > 1
          ? groups.map((g) => (
              <optgroup key={g} label={g}>
                {list(options.filter((x) => (x.group ?? '') === g))}
              </optgroup>
            ))
          : list(options)}
      </select>
    </label>
  );
}
/** Operational suppliers: partners first, then registered ones, then the rest of the directory. */
function supplierOptions(state: AppWorkspace) {
  const partners = new Set(
    partnerSuppliers({...state, travel: travelOf(state)}, localDate()).map((p) => p.id),
  );
  const group = (s: Supplier) =>
    partners.has(s.id)
      ? 'Partner suppliers'
      : s.registration === 'registered'
        ? 'Registered suppliers'
        : 'Supplier directory';
  const order = ['Partner suppliers', 'Registered suppliers', 'Supplier directory'];
  return rankSuppliers(state.suppliers.filter((s) => s.kind === 'supplier'))
    .map((s) => {
      const commission = commissionSummary(s);
      return {id: s.id, label: s.name + (commission && ' · ' + commission), group: group(s)};
    })
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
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
type Preset = {supplierId: string; price: string; base: string};
function Quotes({
  state,
  withSuppliers = false,
  presets = [],
}: {
  state: AppWorkspace;
  withSuppliers?: boolean;
  presets?: Preset[];
}) {
  return (
    <div className="quote-grid">
      {[1, 2].map((n) => (
        <QuoteFields key={n} n={n} state={state} required={withSuppliers} preset={presets[n - 1]} />
      ))}
    </div>
  );
}
/** One side of a comparison. Picking a supplier's recorded commission fills the gross %, still editable. */
function QuoteFields({
  n,
  state,
  required,
  preset,
}: {
  n: number;
  state: AppWorkspace;
  required: boolean;
  preset?: Preset;
}) {
  const initial = state.suppliers.find((s) => s.id === preset?.supplierId),
    initialRate = initial ? usableRates(initial).find((r) => r.gross !== null) : undefined;
  const [supplierId, setSupplierId] = useState(initial?.id ?? ''),
    [rateId, setRateId] = useState(initialRate?.id ?? ''),
    [gross, setGross] = useState(initial ? String(initialRate?.gross ?? '') : n === 1 ? '10' : '');
  const supplier = state.suppliers.find((s) => s.id === supplierId),
    rates = supplier ? usableRates(supplier) : [],
    rate = rates.find((r) => r.id === rateId);
  const options = supplierOptions(state);
  function pick(id: string) {
    const found = rates.find((r) => r.id === id);
    setRateId(id);
    setGross(found?.gross != null ? String(found.gross) : '');
  }
  return (
    <fieldset>
      <legend>Quote {n}</legend>
      <label>
        Supplier {n}
        <select
          aria-label={'Supplier ' + n}
          name={'supplier' + n}
          required={required}
          value={supplierId}
          onChange={(e) => {
            setSupplierId(e.target.value);
            setRateId('');
            setGross('');
          }}
        >
          <option value="">{required ? 'Choose…' : 'No supplier'}</option>
          {[...new Set(options.map((o) => o.group))].map((g) => (
            <optgroup key={g} label={g}>
              {options
                .filter((o) => o.group === g)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      {supplier && (
        <label>
          Recorded commission {n}
          <select
            aria-label={'Recorded commission ' + n}
            value={rateId}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">
              {rates.length ? 'Choose a record…' : 'None recorded: enter manually'}
            </option>
            {rates.map((r) => (
              <option key={r.id} value={r.id}>
                {rateName(r)} · {rateFigure(r)} · {r.status}
              </option>
            ))}
          </select>
        </label>
      )}
      {rate && (
        <p className="small-note">
          {rate.context || 'No applicability recorded.'}
          {rate.gross === null && ' Published as a range: enter the figure you were quoted.'}
          {!rate.id.startsWith('local-') && ' Research figure, not an agreement.'}
        </p>
      )}
      <Field
        name={'price' + n}
        label={'Total EUR ' + n}
        value={preset?.price ?? (n === 1 ? '120' : '110')}
      />
      <Field
        name={'base' + n}
        label={'Commissionable EUR ' + n}
        value={preset?.base ?? (n === 1 ? '100' : '90')}
      />
      <label>
        Gross commission % {n} (optional)
        <input
          aria-label={`Gross commission % ${n} (optional)`}
          name={'gross' + n}
          value={gross}
          onChange={(e) => setGross(e.target.value)}
        />
      </label>
      <Field name={'share' + n} label={'Agency share % ' + n} value="80" />
    </fieldset>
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
  const [source, setSource] = useState(''),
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
        description="Read supplier documents (digital PDFs or pasted text, English or Spanish) and pull out the service, date and price, each with the line it came from. Scanned documents need OCR first."
      />
      <Panel title="Filed in travel files" label="Filed documents">
        {state.tripDocuments?.length ? (
          <Table
            heads={['Document', 'Type', 'Travel file', 'Added', '']}
            rows={state.tripDocuments.map((d) => [
              d.title,
              d.kind,
              travelOf(state).trips.find((t) => t.id === d.tripId)?.destination ?? '—',
              d.createdAt.slice(0, 10),
              <a href={routeHash({module: 'trips', entityId: d.tripId, panel: 'documents'})}>
                Open {d.title}
              </a>,
            ])}
          />
        ) : (
          <p>No documents filed yet. Attach them from the Documents tab of a travel file.</p>
        )}
      </Panel>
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
          correction. Scanned documents require OCR.
        </p>
        <label>
          Document text
          <textarea
            aria-label="Document text"
            placeholder="Paste a supplier confirmation, or choose a file above."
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
            Use sample text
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
    [draftTrip, setDraftTrip] = useState(''),
    [detail, setDetail] = useState(''),
    [only, setOnly] = useState('all');
  const rows = state.proposals ?? [],
    travel = travelOf(state),
    listed = rows.filter(
      (p) => only === 'all' || quoteState(rows, travel.bookings, p, localDate()) === only,
    );
  const openTrip = (id: string) => {
    location.hash = routeHash({module: 'trips', entityId: id, panel: 'quotes'});
  };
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
        description="Draft and internally approve EUR quotes before they go to the customer. Nothing is booked from here."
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
        <label>
          Quote state
          <select value={only} onChange={(e) => setOnly(e.target.value)}>
            {['all', 'draft', 'approved', 'booked', 'expired', 'not selected', 'superseded'].map(
              (s) => (
                <option key={s}>{s}</option>
              ),
            )}
          </select>
        </label>
        <Table
          heads={['Trip', 'Description', 'Total', 'Status', 'Action', 'Quote']}
          rows={listed.map((p) => [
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
            <button key="d" type="button" className="secondary" onClick={() => setDetail(p.id)}>
              Details
            </button>,
          ])}
        />
        {detail && (
          <QuoteDrawer
            state={state}
            id={detail}
            onClose={() => setDetail('')}
            openTrip={openTrip}
          />
        )}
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
const pct = (n: number | null) =>
  n === null ? '—' : `${n.toLocaleString('en-IE', {maximumFractionDigits: 2})}%`;
function Pricing({state, change, notice}: Props) {
  const [result, setResult] = useState<ReturnType<typeof exampleQuote>[] | null>(null);
  // Start from a realistic comparison: the supplier sent by the finder, then the best-placed ones with a rate.
  const [presets] = useState<Preset[]>(() => {
    const chosen = sessionStorage.getItem(QUOTE_SUPPLIER_KEY);
    const priced = rankSuppliers(
      state.suppliers.filter(
        (s) => s.kind === 'supplier' && usableRates(s).some((r) => r.gross !== null),
      ),
    );
    const first =
      priced.find((s) => s.id === chosen) ?? priced.find((s) => s.registration === 'registered');
    // Compare like with like: the second quote is another supplier of the same kind of product.
    const rival =
      first &&
      findSuppliersFor(priced, first.category, priced.length).find(
        (m) => m.supplier.id !== first.id,
      );
    const ids = first ? [first.id, ...(rival ? [rival.supplier.id] : [])] : [];
    return ids.length < 2
      ? []
      : [
          {supplierId: ids[0], price: '3250', base: '2900'},
          {supplierId: ids[1], price: '3100', base: '2750'},
        ];
  });
  useEffect(() => sessionStorage.removeItem(QUOTE_SUPPLIER_KEY), []);
  const [names, setNames] = useState<string[]>([]),
    [compared, setCompared] = useState<Quote[]>([]);
  const travel = travelOf(state),
    partners = partnerSuppliers({...state, travel}, localDate());
  const terms = partners.flatMap((p) => p.agreements.map((a) => ({supplier: p.name, ...a})));
  const margins = commissionRows(
    travel,
    state.commercialLinks ?? [],
    state.commissionLedger ?? [],
  ).map((r) => {
    const value = travel.bookings.find((b) => b.id === r.bookingId)?.total ?? 0,
      commission = r.confirmed ?? r.estimate;
    return {
      ...r,
      value,
      commission,
      basis: r.confirmed !== null ? 'Confirmed' : r.estimate !== null ? 'Estimated' : 'No rate',
      share: commission !== null && value ? (commission / value) * 100 : null,
    };
  });
  const known = margins.filter((m) => m.commission !== null),
    knownValue = known.reduce((n, m) => n + m.value, 0),
    knownCommission = known.reduce((n, m) => n + (m.commission ?? 0), 0);
  return (
    <>
      <Heading
        title="Pricing & commissions"
        description="Commission terms agreed with each supplier, the margin each booking leaves the agency, and a calculator to compare two quotes before you offer them."
      />
      <Panel title="Commission terms" label="Commission terms">
        {terms.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'Supplier',
                    'Product',
                    'Gross',
                    'Agency share',
                    'Net to agency',
                    'Valid until',
                    'Payment terms',
                  ].map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {terms.map((t) => (
                  <tr key={t.supplier + t.product}>
                    <th scope="row">{t.supplier}</th>
                    <td>{t.product}</td>
                    <td>{pct(t.grossPct)}</td>
                    <td>{pct(t.sharePct)}</td>
                    <td>
                      <strong>{pct(t.netPct)}</strong>
                    </td>
                    <td className="nowrap">
                      {t.until ?? '—'}
                      {t.state !== 'current' && (
                        <small className="cell-note alert-high">
                          {t.state === 'unsigned' ? 'not signed' : t.state}
                        </small>
                      )}
                    </td>
                    <td>{t.paymentTerms || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No agreements recorded. Add one from a supplier profile in Supplier intelligence.</p>
        )}
      </Panel>
      <Panel title="Margin by booking" label="Margin by booking">
        <p className="small-note">
          Supplier-confirmed commission where it exists, otherwise the estimate from the agreement.
          {knownValue > 0 &&
            ` Average across bookings with a figure: ${pct((knownCommission / knownValue) * 100)} of booking value.`}
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Booking',
                  'Supplier',
                  'Booking value',
                  'Agency commission',
                  'Basis',
                  'Margin',
                ].map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {margins.map((m) => (
                <tr key={m.bookingId}>
                  <th scope="row">{m.title}</th>
                  <td>{m.supplierName}</td>
                  <td>{money(m.value)}</td>
                  <td>{money(m.commission)}</td>
                  <td>{m.basis}</td>
                  <td>{pct(m.share)}</td>
                </tr>
              ))}
              {!margins.length && (
                <tr>
                  <td colSpan={6}>No bookings recorded from a quote yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Compare two quotes">
        <form
          onChange={() => setResult(null)}
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const quotes = getQuotes(read(e.currentTarget));
              setCompared(quotes);
              setNames(
                quotes.map(
                  (q, i) =>
                    state.suppliers.find((s) => s.id === q.supplierId)?.name ?? `Quote ${i + 1}`,
                ),
              );
              setResult(quotes.map((q) => exampleQuote(q.price, q.base, q.gross, q.share)));
            } catch (e) {
              setResult(null);
              notice(error(e));
            }
          }}
        >
          <Quotes state={state} presets={presets} />
          <button>Calculate comparison</button>
        </form>
        {result && (
          <>
            {result[0].netCents !== null &&
              result[1].netCents !== null &&
              result[0].netCents !== result[1].netCents && (
                <p role="note" className="margin-verdict">
                  <strong>
                    {names[result[0].netCents > result[1].netCents ? 0 : 1]} leaves the agency{' '}
                    {money(
                      result[0].netCents > result[1].netCents
                        ? result[0].netCents - result[1].netCents
                        : result[1].netCents - result[0].netCents,
                    )}{' '}
                    more commission.
                  </strong>
                </p>
              )}
            <Table
              heads={['Quote', 'Customer price', 'Gross', 'Atlas net']}
              rows={result.map((r, i) => [
                names[i] ?? i + 1,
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
            <SaveComparison
              key={JSON.stringify(compared)}
              state={state}
              change={change}
              notice={notice}
              options={compared.flatMap((q, i) => {
                const supplier = state.suppliers.find((s) => s.id === q.supplierId);
                return supplier ? [{supplier, result: result[i]}] : [];
              })}
            />
          </>
        )}
      </Panel>
    </>
  );
}
/** Turn the chosen side of a comparison into a quote in a travel file, keeping the supplier and commission. */
function SaveComparison({
  state,
  change,
  notice,
  options,
}: Props & {options: {supplier: Supplier; result: ReturnType<typeof exampleQuote>}[]}) {
  const trips = travelOf(state).trips;
  const [supplierId, setSupplierId] = useState(options[0]?.supplier.id ?? ''),
    [tripId, setTripId] = useState(''),
    [title, setTitle] = useState(''),
    [lead, setLead] = useState(''),
    [saved, setSaved] = useState('');
  if (!options.length)
    return <p className="small-note">Choose a supplier to save a side as a trip quote.</p>;
  return (
    <form
      className="fields"
      aria-label="Save as trip quote"
      onSubmit={async (e) => {
        e.preventDefault();
        const chosen = options.find((o) => o.supplier.id === supplierId);
        if (!chosen) return;
        const id = crypto.randomUUID(),
          cents = String(chosen.result.priceCents);
        const ok = await change((s) => ({
          ...s,
          ...createQuote(
            s,
            travelOf(s),
            {kind: 'quick', id, tripId, title: title.trim(), amount: eurString(cents)},
            leadChoice(lead),
          ),
          commercialLinks: [
            ...(s.commercialLinks ?? []),
            {
              proposalId: id,
              supplierId: chosen.supplier.id,
              supplierName: chosen.supplier.name,
              priceCents: cents,
              netCents: chosen.result.netCents === null ? null : String(chosen.result.netCents),
            },
          ],
        }));
        if (ok) {
          setSaved(tripId);
          notice('Quote saved in the travel file with ' + chosen.supplier.name + '.');
        }
      }}
    >
      <label>
        Save which option
        <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
          {options.map((o) => (
            <option key={o.supplier.id} value={o.supplier.id}>
              {o.supplier.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Travel file
        <select
          required
          value={tripId}
          onChange={(e) => {
            setTripId(e.target.value);
            setLead('');
            setSaved('');
          }}
        >
          <option value="">Choose a trip…</option>
          {trips.map((t) => (
            <option key={t.id} value={t.id}>
              {t.destination} · {t.start}
            </option>
          ))}
        </select>
      </label>
      <label>
        Quote title
        <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      {tripId && <QuoteLeadPicker state={state} tripId={tripId} value={lead} onChange={setLead} />}
      <button disabled={!!saved}>Save as trip quote</button>
      {saved && (
        <a href={routeHash({module: 'trips', entityId: saved, panel: 'quotes'})}>
          Open the travel file
        </a>
      )}
    </form>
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
        description="Turn a supplier offer into a reviewed quote: read the offer, compare two suppliers on price and agency commission, approve, and Atlas adds the quote and the planned activity to the trip."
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
          heads={['Proposal', 'Supplier snapshot', 'Price', 'Net commission']}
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
export function Rules({state, change, notice, embedded = false}: Props & {embedded?: boolean}) {
  const [candidates, setCandidates] = useState<
    Awaited<ReturnType<typeof runReminderRule>>['candidates'] | null
  >(null);
  const [busy, setBusy] = useState(false),
    [editing, setEditing] = useState<string | null>(null),
    [selection, setSelection] = useState('');
  const rules = state.rules ?? [],
    history = state.ruleHistory ?? [],
    edit = rules.find((r) => r.id === editing),
    selected = rules.find((r) => r.id === selection) ?? rules.find((r) => r.enabled);
  async function save(draft: RuleDraft) {
    setBusy(true);
    try {
      const r = validateRule({
        id: edit?.id ?? crypto.randomUUID(),
        name: draft.name,
        days: Number(draft.days),
        minCents: euroCents(draft.minimum),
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
        return true;
      }
    } catch (e) {
      notice(error(e));
    } finally {
      setBusy(false);
    }
    return false;
  }
  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const get = read(e.currentTarget);
    setBusy(true);
    try {
      const rule = rules.find((r) => r.id === get('rule'));
      if (!rule) throw Error('Select a rule.');
      const result = await runReminderRule(travelOf(state), rule, get('date'), crypto.randomUUID());
      setCandidates(result.candidates);
      if (
        await change((s) => ({
          ...s,
          ruleHistory: [result.history, ...(s.ruleHistory ?? [])].slice(0, 100),
        }))
      )
        notice(
          result.history.status === 'completed'
            ? result.history.matches + ' candidate(s). No messages sent.'
            : 'Preview failed.',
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
      {!embedded && (
        <Heading
          title="Payment reminder rules"
          description="Rules that find customers to remind about a balance before departure."
        />
      )}
      <p className="small-note">
        A rule finds trips departing within a number of days that still owe at least a minimum
        amount. Running it lists the customers to remind and keeps the result in the history; no
        message is sent from here.
      </p>
      <Panel title={edit ? 'Edit reminder rule' : 'Create reminder rule'}>
        <RuleWizard
          key={edit?.id ?? 'new'}
          travel={travelOf(state)}
          initial={{
            name: edit?.name ?? 'Upcoming payment check',
            days: String(edit?.days ?? 30),
            minimum: edit ? (edit.minCents / 100).toFixed(2) : '1',
          }}
          busy={busy}
          onSave={save}
          onCancel={edit ? () => setEditing(null) : undefined}
        />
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
          <Field name="date" label="Reference date" value={localDate()} type="date" />
          <button disabled={busy || !selected?.enabled}>Run preview</button>
        </form>
        {candidates && (
          <Table
            heads={['Trip', 'Departure', 'Outstanding']}
            rows={candidates.map((x) => [x.destination, x.start, money(x.outstanding)])}
          />
        )}
      </Panel>
      <Panel title="Workflow preview">
        <p>
          {selected
            ? 'Rule: ' + selected.name + (selected.enabled ? ' · Enabled' : ' · Disabled')
            : 'Default preview. Save a rule to run it.'}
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
        <p>Fixed conditions, run only when you ask. No emails, payments or bookings are made.</p>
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
export function Audit({state, notice, embedded = false}: Props & {embedded?: boolean}) {
  const [r, setR] = useState<Awaited<ReturnType<typeof auditWorkflow>> | null>(null),
    [busy, setBusy] = useState(false);
  return (
    <>
      {!embedded && (
        <Heading
          title="Supplier data checks"
          description="Check the supplier records for missing registration and terms."
        />
      )}
      <Panel title="Supplier data audit">
        <p className="small-note">
          Counts supplier records that still need registration or commission terms checked, with the
          steps that produced each count.
        </p>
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
            <p>Check {r.status}.</p>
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
  }
}
