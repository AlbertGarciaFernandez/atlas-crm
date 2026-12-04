import {RateScopeEditor} from './rate-rules.tsx';
import {localDate} from '../src/dates.ts';
import {suggestRate} from '../src/rate-rules.ts';
import {commissionSummary, rankSuppliers} from '../src/supplier-commission.ts';
import {tripSourcingDefaults} from '../src/sales.ts';
import {createQuote, quoteLeadCandidates} from '../src/application/quotes.ts';
import {seedLeads} from '../src/sales.ts';
import {QuoteLeadPicker, leadChoice} from './quote-lead.tsx';
import {
  addLocalAgreement,
  archiveLocalAgreement,
  findCandidates,
  candidateContext,
  type AgreementInput,
} from '../src/supplier-agreements.ts';
import {useState, type FormEvent} from 'react';
import {
  compareSourcing,
  eurString,
  selectSourcingOption,
  type CommercialBasis,
  type SourcingOption,
  type SourcingRow,
} from '../src/sourcing.ts';
export const basisLabels: Record<CommercialBasis, string> = {
  agreement: 'Applicable agreement',
  research: 'Research rate (not contractual)',
  manual: 'Manual estimate',
  unknown: 'Commission unknown',
};
import {supplierCategories, type Supplier} from '../src/demo-model.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
const money = (v: string | null) =>
  v === null
    ? 'Unknown'
    : new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(Number(v) / 100);
const pct = (v: number | null) => (v === null ? 'Unknown' : v + '%');
function ExternalLink({url, label}: {url: string; label: string}) {
  try {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password)
      return <span>Not available</span>;
    return (
      <a className="text-button" href={u.href} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  } catch {
    return <span>Not available</span>;
  }
}
export function SupplierRates({
  supplier,
  change,
  section,
}: {
  supplier: Supplier;
  section?: 'commercial' | 'rates' | 'sources';
  change?: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
}) {
  const rates = supplier.details?.rates ?? [],
    r = supplier.details?.research;
  const [busy, setBusy] = useState(false),
    [adding, setAdding] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!change) return;
    const f = e.currentTarget,
      d = new FormData(f),
      g = (k: string) => String(d.get(k) ?? '');
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          ...addLocalAgreement(s, supplier.id, {
            id: 'local-' + crypto.randomUUID(),
            brand: g('brand'),
            product: g('product'),
            gross: g('gross'),
            base: g('base'),
            paymentTerms: g('terms'),
            checkedAt: g('date'),
            reference: g('reference'),
            context: g('context'),
            status: g('status') as AgreementInput['status'],
          }),
        }))
      )
        setAdding(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      {(!section || section === 'commercial') &&
        (r ? (
          <>
            <h3>Commercial profile</h3>
            <p>{r.description || 'No verified description in source.'}</p>
            <dl>
              {[
                ['Products', r.products],
                ['Specialties', r.specialties],
                ['Destinations', r.destinations],
                ['Admitted markets', r.markets],
                ['Directory markets', r.directoryMarkets],
                ['Registration requirements', r.requirements],
                ['Agent benefits', r.benefits],
                ['Training', r.training],
                ['Advantages', r.advantages],
                ['Disadvantages', r.disadvantages],
              ].map(([k, v]) => (
                <div key={String(k)}>
                  <dt>{k}</dt>
                  <dd>{(v as string[]).join(', ') || 'Not documented'}</dd>
                </div>
              ))}
              <div>
                <dt>Research confidence</dt>
                <dd>
                  {r.confidence || 'Unknown'} · {r.checkedAt || 'Date unknown'}
                </dd>
              </div>
            </dl>
            <div className="actions">
              <ExternalLink url={r.website} label="Official website" />
              <ExternalLink url={r.agentPortal} label="Agent portal" />
              <ExternalLink url={r.registrationUrl} label="Registration" />
            </div>
          </>
        ) : (
          <p>No commercial profile imported yet.</p>
        ))}
      {(!section || section === 'rates') && (
        <>
          <h3>Commission records</h3>
          <p>
            Imported research and locally recorded agreements. Never assume a rate applies to every
            route, sailing or market. Confidential terms remain local.
          </p>
          {rates.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {['Brand / product', 'Gross', 'Range', 'Status', 'Source / terms'].map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rates.map((r) => (
                    <tr key={r.id}>
                      <td>{[r.brand, r.product].filter(Boolean).join(' · ') || 'General'}</td>
                      <td>{pct(r.gross)}</td>
                      <td>
                        {r.min === null && r.max === null
                          ? 'Unknown'
                          : pct(r.min) + '–' + pct(r.max)}
                      </td>
                      <td>{r.status}</td>
                      <td>
                        {r.context || 'No context'}
                        <br />
                        {r.base || 'Base unknown'}
                        <br />
                        {r.paymentTerms || 'Payment terms unknown'}
                        <br />
                        {r.checkedAt || 'Date unknown'}
                        <br />
                        {r.sources.join(', ')}
                        {change && <RateScopeEditor supplier={supplier} rate={r} change={change} />}
                        {change && r.id.startsWith('local-') && r.status !== 'archived' && (
                          <div>
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() => {
                                if (
                                  confirm(
                                    'Archive this rate? Existing proposal snapshots remain unchanged.',
                                  )
                                )
                                  void change((s) => ({
                                    ...s,
                                    ...archiveLocalAgreement(s, supplier.id, r.id),
                                  }));
                              }}
                            >
                              Archive rate
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>
              No imported rates. Import the authorized research JSON to see its actual rate records.
            </p>
          )}
          {change && supplier.kind === 'supplier' && (
            <>
              <button className="secondary" onClick={() => setAdding((v) => !v)}>
                {adding ? 'Close agreement editor' : 'Add local agreement'}
              </button>
              {adding && (
                <form className="fields" onSubmit={save}>
                  <label>
                    Agreement brand
                    <input name="brand" maxLength={180} />
                  </label>
                  <label>
                    Agreement product
                    <input name="product" required maxLength={180} />
                  </label>
                  <label>
                    Gross commission %<input name="gross" required />
                  </label>
                  <label>
                    Commissionable base terms
                    <input name="base" required maxLength={1000} />
                  </label>
                  <label>
                    Payment terms
                    <input name="terms" maxLength={1000} />
                  </label>
                  <label>
                    Checked date
                    <input name="date" type="date" required />
                  </label>
                  <label>
                    Private source reference
                    <input name="reference" required maxLength={500} />
                  </label>
                  <label>
                    Market / applicability
                    <input name="context" required maxLength={1000} />
                  </label>
                  <label>
                    Evidence status
                    <select name="status" aria-label="Evidence status">
                      <option value="estimated">Estimated</option>
                      <option value="confirmed">Confirmed by agent</option>
                    </select>
                  </label>
                  <button disabled={busy}>Save local agreement</button>
                </form>
              )}
            </>
          )}
        </>
      )}
      {(!section || section === 'sources') &&
        (r ? (
          <>
            <h3>Research sources</h3>
            <ul>
              {r.sources.map((s) => (
                <li key={s.id}>
                  <ExternalLink url={s.url} label={s.title || s.id} />{' '}
                  <small>
                    {s.type} · {s.checkedAt}
                  </small>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>No research evidence imported yet.</p>
        ))}
    </section>
  );
}
const blank = (): SourcingOption => ({
  terms: {cancellation: 'unknown', deposit: '', paymentTerms: ''},
  supplierId: '',
  rateId: '',
  price: '',
  base: '',
  share: '80',
  manualGross: '',
  comparable: false,
});
export function TripSourcing({
  state,
  tripId,
  change,
}: {
  state: AppWorkspace;
  tripId: string;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
}) {
  const linkedInquiry = (state.leads ?? []).find((l) => l.tripId === tripId);
  const inquiry = linkedInquiry ? tripSourcingDefaults(linkedInquiry) : undefined,
    availableCategories = [...new Set(state.suppliers.flatMap((s) => supplierCategories(s)))];
  const preferredCategory =
    inquiry?.brief?.type === 'cruise'
      ? availableCategories.find((c) => /^(ocean cruises|cruceros|cruceros marítimos)$/i.test(c))
      : inquiry?.brief?.type === 'theme-parks'
        ? availableCategories.find((c) => /theme parks|parques/i.test(c))
        : undefined;
  const trip = travelOf(state).trips.find((t) => t.id === tripId);
  const [brand, setBrand] = useState(''),
    [product, setProduct] = useState(''),
    [bookingDate, setBookingDate] = useState(localDate());
  const [category, setCategory] = useState(preferredCategory ?? ''),
    [query, setQuery] = useState(''),
    [budget, setBudget] = useState(inquiry ? (inquiry.budgetCents / 100).toFixed(2) : '3000'),
    [options, setOptions] = useState<SourcingOption[]>([blank(), blank()]),
    [review, setReview] = useState<SourcingRow[] | null>(null),
    [chosen, setChosen] = useState(''),
    [approved, setApproved] = useState(false),
    [title, setTitle] = useState(''),
    [reason, setReason] = useState(''),
    [quoteLead, setQuoteLead] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const suppliers = state.suppliers.filter((s) => s.kind === 'supplier'),
    categories = [...new Set(suppliers.flatMap((s) => supplierCategories(s)))].sort();
  const list = rankSuppliers(findCandidates(suppliers, category, query));
  const [market, setMarket] = useState('ES');
  const context = {market, brand, product, bookingDate, travelDate: trip?.start ?? ''};
  function invalidate() {
    setReview(null);
    setChosen('');
    setApproved(false);
    setReason('');
    setError('');
  }
  function patch(i: number, values: Partial<SourcingOption>) {
    invalidate();
    setOptions((old) => old.map((x, j) => (j === i ? {...x, ...values} : x)));
  }
  function compare(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    invalidate();
    try {
      setReview(compareSourcing(state, options, budget, context));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Comparison failed.');
    }
  }
  async function create() {
    if (!review || !chosen || !approved || !title.trim() || !reason.trim()) return;
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      const ok = await change((s) => {
        // Recompare inside the transaction: any change to inputs, rate evidence or trip dates needs a new review.
        const {row: r, selection} = selectSourcingOption(s, {
          options,
          budget,
          context: {
            ...context,
            travelDate: travelOf(s).trips.find((t) => t.id === tripId)?.start ?? '',
          },
          reviewed: review,
          supplierId: chosen,
          reason,
          approved,
        });
        const quote = createQuote(
          s,
          travelOf(s),
          {kind: 'quick', id, tripId, title, amount: eurString(r.priceCents)},
          leadChoice(quoteLead),
        );
        return {
          ...s,
          ...quote,
          commercialLinks: [
            ...(s.commercialLinks ?? []),
            {
              proposalId: id,
              supplierId: r.supplierId,
              supplierName: r.name,
              priceCents: r.priceCents,
              netCents: r.netCents,
            },
          ],
          sourcingEvidence: [
            ...(s.sourcingEvidence ?? []),
            {
              proposalId: id,
              rateLabel: r.rateLabel,
              status: r.status,
              sourceIds: r.sourceIds,
              warnings: r.warnings,
              terms: r.terms,
              selection,
            },
          ],
        };
      });
      if (ok) {
        invalidate();
        setTitle('');
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <h2>Supplier sourcing & commissions</h2>
      {inquiry?.brief && (
        <p>
          Inquiry context: {inquiry.brief.type} · {inquiry.brief.adults} adult(s),{' '}
          {inquiry.brief.children} child(ren) · {inquiry.brief.start} to {inquiry.brief.end} ·{' '}
          {inquiry.brief.preferences || 'No preferences recorded'}
        </p>
      )}
      <p>
        Choose suppliers for this itinerary, enter comparable live quotes manually and calculate
        estimated commission using a local research rate or a labeled manual estimate. All
        operational candidates are selectable; this is not a verified availability search.
      </p>
      <form onSubmit={compare}>
        <fieldset disabled={busy}>
          <div className="fields">
            <label>
              Supplier category
              <select
                aria-label="Supplier category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setOptions([blank(), blank()]);
                  invalidate();
                }}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Find brand, product or destination
              <input
                aria-label="Sourcing search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOptions([blank(), blank()]);
                  invalidate();
                }}
              />
            </label>
            <label>
              Customer budget EUR
              <input
                value={budget}
                onChange={(e) => {
                  setBudget(e.target.value);
                  invalidate();
                }}
                required
              />
            </label>
          </div>
          <div className="fields">
            <label>
              Agreement brand (exact)
              <input
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  invalidate();
                }}
              />
            </label>
            <label>
              Agreement product (exact)
              <input
                value={product}
                onChange={(e) => {
                  setProduct(e.target.value);
                  invalidate();
                }}
              />
            </label>
            <label>
              Sales market (country code)
              <input
                value={market}
                maxLength={2}
                onChange={(e) => {
                  setMarket(e.target.value.toUpperCase());
                  invalidate();
                }}
              />
            </label>
            <label>
              Quote booking date
              <input
                type="date"
                value={bookingDate}
                onChange={(e) => {
                  setBookingDate(e.target.value);
                  invalidate();
                }}
              />
            </label>
          </div>
          <p>
            Structured rate suggestions use the sales market, exact product, brand and
            booking/travel dates. Only confirmed local rules qualify; promotions and exceptions
            outrank standard terms. Ambiguous matches require manual review.
          </p>
          <p>
            {list.length} candidate(s) matching documented catalog fields. Missing destination tags
            are not evidence of availability or unavailability.
          </p>
          {list.length > 0 && (
            <details>
              <summary>Why these candidates ({list.length})</summary>
              <ul className="candidate-context">
                {list.slice(0, 40).map((c) => {
                  const x = candidateContext(c, query, localDate());
                  return (
                    <li key={x.id}>
                      <strong>{x.name}</strong>
                      <span>
                        {x.matches.length
                          ? 'Matched ' +
                            x.matches
                              .map((m) => m.field.toLowerCase() + ' “' + m.value + '”')
                              .join(', ')
                          : 'Matched by category'}
                      </span>
                      <span>Rate: {x.rateNote}</span>
                      <small>
                        Source: {x.source} ·{' '}
                        {x.checkedAt ? 'checked ' + x.checkedAt : 'check date not recorded'}
                      </small>
                    </li>
                  );
                })}
              </ul>
              {list.length > 40 && (
                <p className="small-note">
                  Showing 40 of {list.length}. Refine the search to see the rest.
                </p>
              )}
            </details>
          )}
          <div className="quote-grid">
            {options.map((o, i) => {
              const s = suppliers.find((x) => x.id === o.supplierId),
                suggestion = s
                  ? suggestRate(s, {
                      market,
                      brand,
                      product,
                      bookingDate,
                      travelDate: trip?.start ?? '',
                    })
                  : null;
              return (
                <fieldset key={i}>
                  <legend>Option {i + 1}</legend>
                  <label>
                    Supplier
                    <select
                      aria-label={'Sourcing supplier ' + (i + 1)}
                      value={o.supplierId}
                      required
                      onChange={(e) =>
                        patch(i, {supplierId: e.target.value, rateId: '', manualGross: ''})
                      }
                    >
                      <option value="">Choose supplier…</option>
                      {list.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                          {commissionSummary(x) && ' · ' + commissionSummary(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Commission record
                    <select
                      aria-label={'Commission record ' + (i + 1)}
                      value={o.rateId}
                      onChange={(e) => patch(i, {rateId: e.target.value, manualGross: ''})}
                    >
                      <option value="">Unknown / manual estimate</option>
                      {(s?.details?.rates ?? [])
                        .filter((r) => r.status !== 'archived')
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.brand ?? 'General'} · {r.product || 'Product not set'} ·{' '}
                            {pct(r.gross)} · {r.status}
                          </option>
                        ))}
                    </select>
                  </label>
                  {suggestion?.rate && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        const rate = suggestion.rate!;
                        patch(i, {
                          rateId: rate.id,
                          share: rate.scope!.share,
                          manualGross: '',
                          base: rate.scope!.base === 'total' ? o.price : '',
                        });
                      }}
                    >
                      Apply matching rate · {suggestion.rate.gross}%
                    </button>
                  )}
                  {suggestion?.status === 'ambiguous' && (
                    <p>Conflicting applicable rates: review the agreement manually.</p>
                  )}
                  <label>
                    Total price EUR
                    <input
                      value={o.price}
                      onChange={(e) =>
                        patch(i, {
                          price: e.target.value,
                          ...(s?.details?.rates?.find((r) => r.id === o.rateId)?.scope?.base ===
                          'total'
                            ? {base: e.target.value}
                            : {}),
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    Commissionable amount EUR
                    <input
                      value={o.base}
                      onChange={(e) => patch(i, {base: e.target.value})}
                      required
                    />
                  </label>
                  {!o.rateId && (
                    <label>
                      Manual gross % (optional estimate)
                      <input
                        value={o.manualGross}
                        onChange={(e) => patch(i, {manualGross: e.target.value})}
                      />
                    </label>
                  )}
                  <label>
                    Atlas share % (confirm contract)
                    <input
                      value={o.share}
                      onChange={(e) => patch(i, {share: e.target.value})}
                      required
                    />
                  </label>
                  <label>
                    Cancellation terms
                    <select
                      value={o.terms?.cancellation ?? 'unknown'}
                      onChange={(e) =>
                        patch(i, {
                          terms: {
                            deposit: o.terms?.deposit ?? '',
                            paymentTerms: o.terms?.paymentTerms ?? '',
                            cancellation: e.target.value as
                              | 'unknown'
                              | 'refundable'
                              | 'nonrefundable',
                          },
                        })
                      }
                    >
                      <option value="unknown">Not confirmed</option>
                      <option value="refundable">Refundable under quoted terms</option>
                      <option value="nonrefundable">Non-refundable</option>
                    </select>
                  </label>
                  <label>
                    Required deposit EUR
                    <input
                      value={o.terms?.deposit ?? ''}
                      onChange={(e) =>
                        patch(i, {
                          terms: {
                            cancellation: o.terms?.cancellation ?? 'unknown',
                            paymentTerms: o.terms?.paymentTerms ?? '',
                            deposit: e.target.value,
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Quoted payment / cancellation details
                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={o.terms?.paymentTerms ?? ''}
                      onChange={(e) =>
                        patch(i, {
                          terms: {
                            cancellation: o.terms?.cancellation ?? 'unknown',
                            deposit: o.terms?.deposit ?? '',
                            paymentTerms: e.target.value,
                          },
                        })
                      }
                    />
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={o.comparable}
                      onChange={(e) => patch(i, {comparable: e.target.checked})}
                    />
                    I checked route, dates, service and availability
                  </label>
                  {options.length > 2 && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setOptions((old) => old.filter((_, j) => j !== i));
                        invalidate();
                      }}
                    >
                      Remove option
                    </button>
                  )}
                </fieldset>
              );
            })}
          </div>
          <div className="actions">
            {options.length < 5 && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setOptions((old) => [...old, blank()]);
                  invalidate();
                }}
              >
                Add option
              </button>
            )}
            <button>Compare suppliers</button>
          </div>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      {review && (
        <>
          <h3>Comparison results</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'Supplier',
                    'Price',
                    'Gross',
                    'Atlas net',
                    'Conditions',
                    'Decision support',
                  ].map((h) => (
                    <th scope="col" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {review.map((r) => (
                  <tr key={r.supplierId}>
                    <td>
                      {r.name}
                      <br />
                      <small>
                        {basisLabels[r.basis]} · {r.rateLabel} · {r.status}
                      </small>
                    </td>
                    <td>{money(r.priceCents)}</td>
                    <td>{money(r.grossCents)}</td>
                    <td>{money(r.netCents)}</td>
                    <td>
                      {r.terms?.cancellation ?? 'Unknown'} · Deposit{' '}
                      {money(r.terms?.depositCents ?? null)}
                      <p>{r.terms?.paymentTerms || 'Not documented'}</p>
                    </td>
                    <td>
                      {r.lowestPrice ? 'Lowest comparable price. ' : ''}
                      {r.highestEstimate ? 'Highest known estimate within budget. ' : ''}
                      {!r.withinBudget ? 'Over budget. ' : ''}
                      {r.warnings.join(' ')}
                      {r.sourceIds.length > 0 && <p>Sources: {r.sourceIds.join(', ')}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Unknown commissions are not zero and are not ranked. Highest known estimate does not
            mean best overall or a confirmed rate.
          </p>
          <label>
            Selected supplier
            <select
              aria-label="Selected supplier"
              value={chosen}
              onChange={(e) => {
                setChosen(e.target.value);
                setApproved(false);
              }}
            >
              <option value="">Choose explicitly…</option>
              {review
                .filter((r) => r.comparable && r.withinBudget)
                .map((r) => (
                  <option key={r.supplierId} value={r.supplierId}>
                    {r.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Draft proposal title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={180} />
          </label>
          <QuoteLeadPicker
            state={state}
            tripId={tripId}
            value={quoteLead}
            onChange={setQuoteLead}
          />
          <label>
            Decision reason
            <textarea
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why this option suits the customer (required)"
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => setApproved(e.target.checked)}
            />
            I reviewed the quote, commission terms and customer suitability
          </label>
          <button
            disabled={
              !approved ||
              !chosen ||
              !title.trim() ||
              !reason.trim() ||
              busy ||
              (!quoteLead &&
                quoteLeadCandidates(state.leads ?? seedLeads(travelOf(state)), tripId).length > 1)
            }
            onClick={create}
          >
            Create supplier-linked draft
          </button>
        </>
      )}
    </section>
  );
}
