import {QuoteDrawer} from './quote-drawer.tsx';
import {createQuote} from '../src/application/quotes.ts';
import {localDate} from '../src/dates.ts';
import {QuoteLeadPicker, leadChoice} from './quote-lead.tsx';
import {parseEurCents} from '../src/money.ts';
import {basisLabels} from './sourcing.tsx';
import type {SourcingSelection} from '../src/sourcing.ts';
import {CopyCompanion} from './companions.tsx';
import {Offers} from './offers.tsx';
import {
  acceptAndBook,
  bookingsWithoutAcceptance,
  type AcceptOutcome,
} from '../src/application/booking.ts';
import {useState, type FormEvent} from 'react';
import {
  adjustSchedule,
  installments,
  addTraveler,
  paymentCalendar,
  paymentHistory,
  type LineInput,
  type Traveler,
} from '../src/reservations.ts';
import {approveProposal, proposalText, type Proposal} from '../src/documents.ts';
import {recordPayment, recordRefund, type Trip, type Booking} from '../src/travel.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
import {installmentToken} from './app/route.ts';
const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
const blank = (): LineInput => ({id: crypto.randomUUID(), description: '', quantity: 1, unit: ''});
type Props = {
  section?: 'travelers' | 'quotes' | 'payments';
  state: AppWorkspace;
  trip: Trip;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
};
const today = () => localDate();
function read(form: HTMLFormElement) {
  const f = new FormData(form);
  return (k: string) => String(f.get(k) ?? '');
}
export function PaymentSchedule({booking}: {booking: Booking}) {
  const rows = installments(booking, today());
  if (!rows.length) return <p>No payment deadlines recorded.</p>;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {['Installment', 'Due', 'Amount', 'Paid', 'Outstanding', 'Status'].map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.label}
              tabIndex={-1}
              data-route-source={'payment/' + booking.id + '/' + installmentToken(r.label)}
            >
              <td>{r.label}</td>
              <td>{r.due}</td>
              <td>{money(r.amount)}</td>
              <td>{money(r.paid)}</td>
              <td>{money(r.outstanding)}</td>
              <td>{r.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
/** The sourcing selection behind a proposal, following revisions back to the sourced original. */
function selectionFor(state: AppWorkspace, proposal: Proposal) {
  const rows = state.proposals ?? [];
  let current: Proposal | undefined = proposal;
  for (let i = 0; current && i < 50; i++) {
    const found = state.sourcingEvidence?.find((e) => e.proposalId === current!.id)?.selection;
    if (found) return found;
    current = current.supersedes ? rows.find((p) => p.id === current!.supersedes) : undefined;
  }
  return undefined;
}
const depositDefault = (s: SourcingSelection | undefined) =>
  s?.terms?.depositCents ? (Number(s.terms.depositCents) / 100).toFixed(2) : '0';
function SelectedQuote({proposal, state}: {proposal: Proposal; state: AppWorkspace}) {
  const s = selectionFor(state, proposal);
  if (!s)
    return (
      <p>
        No supplier comparison is linked to this quote. Confirm supplier terms before recording.
      </p>
    );
  const difference = proposal.amountCents - Number(s.priceCents);
  return (
    <div className="selected-quote" aria-label="Selected supplier quote">
      <p>
        <strong>Selected quote:</strong> {s.name} · {money(Number(s.priceCents))} ·{' '}
        {basisLabels[s.basis]}
        {s.netCents !== null
          ? ' · estimated Atlas net ' + money(Number(s.netCents))
          : ' · commission unknown'}
      </p>
      <p>
        Conditions: {s.terms?.cancellation ?? 'unknown'} · deposit{' '}
        {s.terms?.depositCents ? money(Number(s.terms.depositCents)) : 'not confirmed'}
        {s.terms?.paymentTerms ? ' · ' + s.terms.paymentTerms : ''}
      </p>
      <p>Decision reason: {s.reason}</p>
      {difference !== 0 && (
        <p role="note">
          This quote is {money(Math.abs(difference))} {difference > 0 ? 'above' : 'below'} the
          selected supplier price. Check the revision before recording.
        </p>
      )}
      {s.alternatives.length > 0 && (
        <p>
          Not chosen:{' '}
          {s.alternatives.map((a) => a.name + ' (' + money(Number(a.priceCents)) + ')').join(', ')}.
          They cannot be booked from this quote.
        </p>
      )}
    </div>
  );
}
export function TripFile({state, trip, change, section}: Props) {
  const t = travelOf(state),
    rows = (state.proposals ?? []).filter((p) => p.tripId === trip.id),
    bookings = t.bookings.filter((b) => b.tripId === trip.id),
    travelers = (state.travelers ?? []).filter((r) => r.tripId === trip.id);
  const [detail, setDetail] = useState('');
  const [title, setTitle] = useState(''),
    [lines, setLines] = useState<LineInput[]>([blank()]),
    [previous, setPrevious] = useState(''),
    [selected, setSelected] = useState(''),
    [quoteLead, setQuoteLead] = useState(''),
    [convertNote, setConvertNote] = useState(''),
    [busy, setBusy] = useState(false),
    [preview, setPreview] = useState(''),
    [revisionValid, setRevisionValid] = useState(''),
    [revisionIncludes, setRevisionIncludes] = useState(''),
    [revisionExcludes, setRevisionExcludes] = useState('');
  const previousProposal = rows.find((p) => p.id === previous);
  const proposal = rows.find((p) => p.id === selected),
    link = state.commercialLinks?.find((l) => l.proposalId === selected);
  const save = async (fn: (s: AppWorkspace) => AppWorkspace) => {
    setBusy(true);
    try {
      return await change(fn);
    } finally {
      setBusy(false);
    }
  };
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = crypto.randomUUID();
    if (
      await save((s) => {
        return {
          ...s,
          ...createQuote(
            s,
            travelOf(s),
            {
              kind: 'detailed',
              id,
              tripId: trip.id,
              title,
              lines,
              previousId: previous || undefined,
              ...(previousProposal?.offerGroupId
                ? {
                    validUntil: revisionValid,
                    inclusions: revisionIncludes,
                    exclusions: revisionExcludes,
                  }
                : {}),
            },
            leadChoice(quoteLead),
          ),
        };
      })
    ) {
      setTitle('');
      setLines([blank()]);
      setPrevious('');
      setQuoteLead('');
      setSelected(id);
    }
  }
  function revise(p: Proposal) {
    setPrevious(p.id);
    setTitle(p.title);
    setRevisionValid(p.validUntil ?? '');
    setRevisionIncludes(p.inclusions ?? '');
    setRevisionExcludes(p.exclusions ?? '');
    setLines(
      p.lines?.length
        ? p.lines.map((l) => ({...l, unit: (l.unitCents / 100).toFixed(2)}))
        : [{...blank(), description: p.title, unit: (p.amountCents / 100).toFixed(2)}],
    );
    setPreview('');
  }
  async function convert(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      g = (k: string) => String(f.get(k) ?? '');
    if (!f.has('accepted')) return;
    let outcome: AcceptOutcome | undefined;
    // One command records the simulated acceptance, the booking and the exact lead outcome together.
    if (
      await save((s) => {
        const r = acceptAndBook(s, travelOf(s), {
          acceptanceId: crypto.randomUUID(),
          bookingId: crypto.randomUUID(),
          proposalId: selected,
          supplierId: g('supplier'),
          reference: g('reference'),
          deposit: g('deposit'),
          depositDue: g('depositDue'),
          balanceDue: g('balanceDue'),
          installmentCount: Number(g('installmentCount') || '1'),
          source: g('acceptanceSource'),
          effectiveDate: g('acceptanceDate') || null,
          recordedAt: new Date().toISOString(),
          linkedSupplierId: s.commercialLinks?.find((l) => l.proposalId === selected)?.supplierId,
        });
        outcome = r.outcome;
        return r.workspace;
      })
    ) {
      setConvertNote(
        outcome?.kind === 'unchanged'
          ? 'This booking was already recorded. Nothing changed.'
          : (outcome?.note ??
              (outcome?.wonLeadId
                ? 'Booking recorded; the inquiry is marked won.'
                : 'Booking recorded. No open inquiry was linked to this quote.')),
      );
      setSelected('');
    }
  }
  async function traveler(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      g = read(form);
    if (
      await save((s) => ({
        ...s,
        travelers: addTraveler(s.travelers ?? [], travelOf(s), {
          id: crypto.randomUUID(),
          tripId: trip.id,
          firstName: g('first'),
          lastName: g('last'),
          type: g('type') as Traveler['type'],
        }),
      }))
    )
      form.reset();
  }
  // Same parser as saving, so the preview never disagrees with the stored total.
  const total = lines.reduce<number | null>((n, l) => {
    if (n === null) return null;
    try {
      return n + parseEurCents(l.unit || '0') * (Number(l.quantity) || 0);
    } catch {
      return null;
    }
  }, 0);
  return (
    <>
      {(!section || section === 'travelers') && (
        <section className="panel">
          <h2>Travelers</h2>
          <p>Names and age categories only; identity documents are not stored.</p>
          {travelers.map((r) => (
            <div className="customer-trip" key={r.id}>
              <strong>
                {r.firstName} {r.lastName}
              </strong>
              <small>{r.type}</small>
            </div>
          ))}
          <form className="fields" onSubmit={traveler}>
            <label>
              Traveler first name
              <input name="first" required maxLength={100} />
            </label>
            <label>
              Traveler last name
              <input name="last" required maxLength={100} />
            </label>
            <label>
              Traveler type
              <select aria-label="Traveler type" name="type">
                <option value="adult">Adult</option>
                <option value="child">Child</option>
                <option value="infant">Infant</option>
              </select>
            </label>
            <button disabled={busy}>Add traveler</button>
          </form>
          <CopyCompanion state={state} change={change} tripId={trip.id} />
        </section>
      )}
      {(!section || section === 'quotes') && (
        <>
          <Offers key={'offers-' + trip.id} state={state} tripId={trip.id} change={change} />
          <section className="panel">
            <h2>Detailed quotes & versions</h2>
            <p>
              Build itemized proposals. Revising preserves the previous snapshot and requires new
              approval. Supplier commission is not copied into a changed quote.
            </p>
            <form onSubmit={create}>
              <fieldset disabled={busy}>
                <legend>{previous ? 'New revision' : 'New itemized quote'}</legend>
                <label>
                  Quote title
                  <input
                    required
                    maxLength={180}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
                {previousProposal?.offerGroupId && (
                  <>
                    <label>
                      Revised validity
                      <input
                        type="date"
                        required
                        max={trip.start}
                        value={revisionValid}
                        onChange={(e) => setRevisionValid(e.target.value)}
                      />
                    </label>
                    <label>
                      Revised inclusions
                      <textarea
                        maxLength={2000}
                        value={revisionIncludes}
                        onChange={(e) => setRevisionIncludes(e.target.value)}
                      />
                    </label>
                    <label>
                      Revised exclusions
                      <textarea
                        maxLength={2000}
                        value={revisionExcludes}
                        onChange={(e) => setRevisionExcludes(e.target.value)}
                      />
                    </label>
                  </>
                )}
                {lines.map((l, i) => (
                  <div className="fields" key={l.id}>
                    <label>
                      Service {i + 1}
                      <input
                        required
                        maxLength={180}
                        value={l.description}
                        onChange={(e) =>
                          setLines((a) =>
                            a.map((x, j) => (j === i ? {...x, description: e.target.value} : x)),
                          )
                        }
                      />
                    </label>
                    <label>
                      Quantity {i + 1}
                      <input
                        type="number"
                        min={1}
                        max={999}
                        required
                        value={l.quantity}
                        onChange={(e) =>
                          setLines((a) =>
                            a.map((x, j) =>
                              j === i ? {...x, quantity: Number(e.target.value)} : x,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Unit EUR {i + 1}
                      <input
                        required
                        value={l.unit}
                        onChange={(e) =>
                          setLines((a) =>
                            a.map((x, j) => (j === i ? {...x, unit: e.target.value} : x)),
                          )
                        }
                      />
                    </label>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => setLines((a) => a.filter((_, j) => j !== i))}
                      >
                        Remove line {i + 1}
                      </button>
                    )}
                  </div>
                ))}
                <p>Preview total: {total === null ? 'Check the unit amounts' : money(total)}</p>
                <QuoteLeadPicker
                  state={state}
                  tripId={trip.id}
                  previousId={previous || undefined}
                  value={quoteLead}
                  onChange={setQuoteLead}
                />
                <div className="actions">
                  <button
                    type="button"
                    className="secondary"
                    disabled={lines.length >= 50}
                    onClick={() => setLines((a) => [...a, blank()])}
                  >
                    Add line
                  </button>
                  <button>Save itemized quote</button>
                  {previous && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        setPrevious('');
                        setTitle('');
                        setLines([blank()]);
                      }}
                    >
                      Cancel revision
                    </button>
                  )}
                </div>
              </fieldset>
            </form>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {['Quote', 'Version', 'Total', 'Status', 'Actions'].map((h) => (
                      <th scope="col" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const booked = bookings.some((b) => b.proposalId === p.id),
                      otherBooked =
                        !!p.offerGroupId &&
                        bookings.some((b) =>
                          rows.some(
                            (q) => q.id === b.proposalId && q.offerGroupId === p.offerGroupId,
                          ),
                        );
                    return (
                      <tr key={p.id}>
                        <td>
                          {p.title}
                          {p.lines?.map((l) => (
                            <small className="quote-line" key={l.id}>
                              {l.quantity} × {l.description} · {money(l.quantity * l.unitCents)}
                            </small>
                          ))}
                        </td>
                        <td>{p.revision ?? 1}</td>
                        <td>{money(p.amountCents)}</td>
                        <td>
                          {booked
                            ? 'Recorded booking'
                            : otherBooked
                              ? 'Alternative not selected'
                              : p.supersededBy
                                ? 'Superseded'
                                : p.status}
                        </td>
                        <td>
                          <div className="rule-actions">
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => setDetail(p.id)}
                            >
                              Details
                            </button>
                            {!p.supersededBy && !booked && !otherBooked && (
                              <>
                                <button
                                  className="secondary"
                                  disabled={busy}
                                  onClick={() => revise(p)}
                                >
                                  Revise
                                </button>
                                {p.status === 'draft' ? (
                                  <button
                                    className="secondary"
                                    disabled={busy}
                                    onClick={() => {
                                      if (confirm('Approve this quote internally?'))
                                        void save((s) => ({
                                          ...s,
                                          proposals: approveProposal(s.proposals ?? [], p.id),
                                        }));
                                    }}
                                  >
                                    Approve quote
                                  </button>
                                ) : (
                                  <button
                                    className="secondary"
                                    onClick={() => {
                                      setSelected(p.id);
                                      setPreview(proposalText(p, trip.destination));
                                    }}
                                  >
                                    Review & convert
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {detail && <QuoteDrawer state={state} id={detail} onClose={() => setDetail('')} />}
            {!rows.length && <p>No quotes in this file.</p>}
            {proposal &&
              !proposal.supersededBy &&
              proposal.status === 'approved' &&
              !bookings.some((b) => b.proposalId === proposal.id) && (
                <form key={proposal.id} onSubmit={convert}>
                  <fieldset disabled={busy}>
                    <legend>Record accepted quote as booking</legend>
                    <p>
                      {proposal.title} · {money(proposal.amountCents)}
                    </p>
                    <SelectedQuote proposal={proposal} state={state} />
                    <p>
                      Record the booking confirmed with the supplier. Atlas does not contact the
                      supplier or take payment.
                    </p>
                    {bookings.length > 0 && (
                      <p>
                        Existing bookings in this trip: {bookings.length}. Do not duplicate an
                        existing booking.
                      </p>
                    )}
                    <label>
                      Booking supplier
                      <select
                        aria-label="Booking supplier"
                        name="supplier"
                        required
                        defaultValue={link?.supplierId ?? ''}
                      >
                        <option value="">Select…</option>
                        {state.suppliers
                          .filter(
                            (s) =>
                              s.kind === 'supplier' &&
                              s.eligibility !== false &&
                              (!link || s.id === link.supplierId),
                          )
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Supplier confirmation reference
                      <input name="reference" required maxLength={100} />
                    </label>
                    <div className="fields">
                      <label>
                        Deposit EUR
                        <input
                          name="deposit"
                          required
                          defaultValue={depositDefault(selectionFor(state, proposal))}
                        />
                      </label>
                      <label>
                        Deposit due
                        <input type="date" name="depositDue" required max={trip.start} />
                      </label>
                      <label>
                        Balance due
                        <input type="date" name="balanceDue" required max={trip.start} />
                      </label>
                      <label>
                        Balance installments
                        <select
                          name="installmentCount"
                          aria-label="Balance installments"
                          defaultValue="1"
                        >
                          {[1, 2, 4, 6, 12].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <p>
                      Deposit is separate. Balance installments are spread over the chosen dates
                      with exact cent rounding. Confirm supplier payment terms before recording.
                    </p>
                    <div className="fields">
                      <label>
                        Acceptance source
                        <select
                          name="acceptanceSource"
                          aria-label="Acceptance source"
                          required
                          defaultValue=""
                        >
                          <option value="">Select…</option>
                          <option value="email">Email</option>
                          <option value="phone">Phone</option>
                          <option value="in-person">In person</option>
                          <option value="signed-document">Signed document</option>
                          <option value="other">Other</option>
                        </select>
                      </label>
                      <label>
                        Acceptance date (if known)
                        <input
                          type="date"
                          name="acceptanceDate"
                          max={new Date().toISOString().slice(0, 10)}
                        />
                      </label>
                    </div>
                    <p>
                      Leave the date empty if you don’t know when the customer accepted; Atlas will
                      not guess it.
                    </p>
                    <label className="check">
                      <input type="checkbox" name="accepted" required />I recorded customer
                      acceptance and the supplier confirmation
                    </label>
                    <button>Record booking from quote</button>
                  </fieldset>
                </form>
              )}
            {convertNote && <p role="status">{convertNote}</p>}
            {preview && (
              <details>
                <summary>Approved proposal text</summary>
                <pre className="quote-preview">{preview}</pre>
              </details>
            )}
          </section>
        </>
      )}
      {(!section || section === 'payments') && (
        <section className="panel">
          <h2>Reservation records & payment deadlines</h2>
          {bookingsWithoutAcceptance({...t, bookings}, state.acceptances ?? []).length > 0 && (
            <p className="small-note">
              Recorded before acceptance details existed:{' '}
              {bookingsWithoutAcceptance({...t, bookings}, state.acceptances ?? [])
                .map((b) => b.reference ?? b.title)
                .join(', ')}
              . Review the acceptance outside Atlas; it is not inferred.
            </p>
          )}
          {bookings.map((b) => (
            <div className="reservation-record" key={b.id}>
              <h3 tabIndex={-1} data-route-source={'booking/' + b.id}>
                {b.title}
              </h3>
              <p>
                {b.supplierName ?? 'Supplier not recorded'} · {b.reference ?? 'No reference'} ·{' '}
                {money(b.total - b.paid)} outstanding
              </p>
              <PaymentSchedule booking={b} />
              <PaymentHistory booking={b} />
              {b.paid < b.total && (
                <form
                  className="fields"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget,
                      g = read(form);
                    if (
                      await save((s) => ({
                        ...s,
                        travel: recordPayment(
                          travelOf(s),
                          b.id,
                          g('paid'),
                          new Date().toISOString(),
                          g('receipt'),
                        ),
                      }))
                    )
                      form.reset();
                  }}
                >
                  <label>
                    Payment EUR
                    <input name="paid" required />
                  </label>
                  <label>
                    Receipt reference
                    <input name="receipt" required maxLength={100} />
                  </label>
                  <button disabled={busy}>Record payment for {b.title}</button>
                </form>
              )}
              <AdjustPlan booking={b} busy={busy} save={save} />
              <RecordRefund booking={b} busy={busy} save={save} />
            </div>
          ))}
        </section>
      )}
    </>
  );
}

type Save = (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
const planText = (b: Booking) =>
  (
    b.schedule?.balanceInstallments ??
    (b.schedule ? [{due: b.schedule.balanceDue, amount: b.total - b.schedule.depositCents}] : [])
  )
    .map((r) => r.due + ' ' + (r.amount / 100).toFixed(2))
    .join('\n');
/** Parse "YYYY-MM-DD amount" lines with the shared EUR contract. */
function parsePlan(text: string) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, i) => {
      const m = /^(\S+)\s+(\S+)$/.exec(l);
      if (!m) throw Error(`Line ${i + 1}: write a due date and an amount, e.g. 2027-02-01 500,00.`);
      return {due: m[1], amount: parseEurCents(m[2], {positive: true})};
    });
}
/** Adjust the balance installments with a reason. Covered installments stay as they are. */
function AdjustPlan({booking, busy, save}: {booking: Booking; busy: boolean; save: Save}) {
  const [error, setError] = useState('');
  if (!booking.schedule) return null;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const g = read(e.currentTarget);
    setError('');
    let message = '';
    const ok = await save((s) => {
      try {
        return {
          ...s,
          travel: adjustSchedule(travelOf(s), booking.id, {
            installments: parsePlan(g('plan')),
            reason: g('planReason'),
            at: new Date().toISOString(),
          }),
        };
      } catch (x) {
        message = x instanceof Error ? x.message : String(x);
        throw x;
      }
    });
    if (!ok && message) setError(message);
  }
  return (
    <details>
      <summary>Adjust payment plan</summary>
      <form className="fields" onSubmit={submit}>
        <label>
          Balance installments (one per line: due date and EUR amount)
          <textarea name="plan" rows={4} defaultValue={planText(booking)} key={planText(booking)} />
        </label>
        <label>
          Plan change reason
          <input name="planReason" maxLength={500} />
        </label>
        <button disabled={busy}>Save payment plan for {booking.title}</button>
        {error && <p role="alert">{error}</p>}
        {!!booking.scheduleHistory?.length && (
          <p className="small-note">
            {booking.scheduleHistory.length} earlier plan(s) kept · last change:{' '}
            {booking.scheduleHistory.at(-1)!.reason}
          </p>
        )}
      </form>
    </details>
  );
}
/** Record a refund adjustment against one original receipt. No money is moved. */
function RecordRefund({booking, busy, save}: {booking: Booking; busy: boolean; save: Save}) {
  const receipts = (booking.payments ?? []).filter((p) => p.reference);
  const [error, setError] = useState('');
  if (!receipts.length) return null;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      g = read(form);
    setError('');
    let message = '';
    const ok = await save((s) => {
      try {
        return {
          ...s,
          travel: recordRefund(travelOf(s), booking.id, {
            amount: g('refundAmount'),
            reference: g('refundReference'),
            originalReference: g('original'),
            reason: g('refundReason'),
            recordedAt: new Date().toISOString(),
          }),
        };
      } catch (x) {
        message = x instanceof Error ? x.message : String(x);
        throw x;
      }
    });
    if (ok) form.reset();
    else if (message) setError(message);
  }
  return (
    <details>
      <summary>Record refund adjustment</summary>
      <p className="small-note">
        A refund is a new movement that points at the original receipt. The original payment stays
        in the history. No money is moved.
      </p>
      <form className="fields" onSubmit={submit}>
        <label>
          Original receipt
          <select name="original" aria-label="Original receipt" required>
            {receipts.map((p) => (
              <option key={p.reference} value={p.reference}>
                {p.reference} · {money(p.amount)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Refund EUR
          <input name="refundAmount" required />
        </label>
        <label>
          Refund reference
          <input name="refundReference" required maxLength={100} />
        </label>
        <label>
          Refund reason
          <input name="refundReason" maxLength={500} />
        </label>
        <button disabled={busy}>Record refund for {booking.title}</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
export function PaymentHistory({booking}: {booking: Booking}) {
  const h = paymentHistory(booking);
  return (
    <details>
      <summary>Recorded payment history</summary>
      {h.openingPaid > 0 && (
        <p>{money(h.openingPaid)} opening paid balance (transaction dates not recorded).</p>
      )}
      {h.entries.map((p, i) => (
        <div className="customer-trip" key={i}>
          <strong>{money(p.amount)}</strong>
          <small>
            {new Date(p.recordedAt).toLocaleString()} {p.reference ? ' · ' + p.reference : ''}
          </small>
        </div>
      ))}
      {h.refunds.map((r) => (
        <div className="customer-trip" key={r.reference}>
          <strong>−{money(r.amount)} refund</strong>
          <small>
            {new Date(r.recordedAt).toLocaleString()} · {r.reference} · against{' '}
            {r.originalReference} · {r.reason}
          </small>
        </div>
      ))}
      {!h.entries.length && !h.openingPaid && <p>No payments recorded.</p>}
    </details>
  );
}
export function GlobalPayments({
  state,
  openTrip,
}: {
  state: AppWorkspace;
  openTrip: (id: string) => void;
}) {
  const travel = travelOf(state),
    [date, setDate] = useState(today()),
    [filter, setFilter] = useState('open');
  const all = paymentCalendar(travel, date || today()),
    rows = all.filter(
      (r) =>
        filter === 'all' ||
        (filter === 'open' && r.outstanding > 0) ||
        (filter === 'overdue' && r.status === 'overdue') ||
        (filter === 'paid' && r.status === 'paid'),
    );
  return (
    <section className="panel">
      <h2>Payment deadline calendar</h2>
      <div className="fields">
        <label>
          Calendar reference date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Calendar filter
          <select
            aria-label="Calendar filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="open">Outstanding</option>
            <option value="overdue">Overdue</option>
            <option value="paid">Paid</option>
            <option value="all">All</option>
          </select>
        </label>
      </div>
      <p>
        {money(all.filter((r) => r.status === 'overdue').reduce((n, r) => n + r.outstanding, 0))}{' '}
        overdue on reference date ·{' '}
        {travel.bookings.filter((b) => !b.schedule && b.paid < b.total).length} outstanding
        booking(s) without deadlines.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {[
                'Travel file',
                'Booking',
                'Installment',
                'Due',
                'Outstanding',
                'Status',
                'Action',
              ].map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bookingId + '-' + r.label}>
                <td>{travel.trips.find((t) => t.id === r.tripId)?.destination}</td>
                <td>{r.title}</td>
                <td>{r.label}</td>
                <td>{r.due}</td>
                <td>{money(r.outstanding)}</td>
                <td>{r.status}</td>
                <td>
                  <button className="secondary" onClick={() => openTrip(r.tripId)}>
                    Open travel file
                  </button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={7}>No matching deadlines.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
