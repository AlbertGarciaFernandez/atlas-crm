import {useState, type FormEvent} from 'react';
import {
  commissionRows,
  compareStatement,
  confirmCommission,
  reconcileCommission,
  recordCommissionAdjustment,
  recordCommissionReceipt,
  reverseCommissionReceipt,
  type CommissionRecord,
} from '../src/commission-ledger.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
const money = (n: number | null) =>
  n === null
    ? 'Unknown'
    : new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
type Props = {
  state: AppWorkspace;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
  tripId?: string;
  openTrip?: (id: string) => void;
};
type Ledger = CommissionRecord[];
const statusLabels = {
  unconfirmed: 'Not confirmed',
  confirmed: 'Confirmed',
  partial: 'Partly received',
  received: 'Fully received',
  reconciled: 'Reconciled',
} as const;

export function CommissionLedger({state, change, tripId, openTrip}: Props) {
  const rows = commissionRows(
    travelOf(state),
    state.commercialLinks ?? [],
    state.commissionLedger ?? [],
  ).filter((r) => !tripId || r.tripId === tripId);
  const [selected, setSelected] = useState(''),
    [busy, setBusy] = useState(false),
    [statement, setStatement] = useState(''),
    [reviewed, setReviewed] = useState(false);
  const row = rows.find((r) => r.bookingId === selected);
  const sums = {
    estimated: rows.reduce((n, r) => n + (r.estimate ?? 0), 0),
    confirmed: rows.reduce((n, r) => n + (r.confirmed ?? 0), 0),
    received: rows.reduce((n, r) => n + r.received, 0),
  };
  let comparison: ReturnType<typeof compareStatement> | null = null,
    comparisonError = '';
  if (statement.trim()) {
    try {
      comparison = compareStatement(state.commissionLedger ?? [], statement);
    } catch (e) {
      comparisonError = e instanceof Error ? e.message : String(e);
    }
  }
  const now = () => new Date().toISOString();
  /** Run one ledger command; the form resets only when the workspace saved. */
  async function save(
    e: FormEvent<HTMLFormElement>,
    fn: (ledger: Ledger, g: (k: string) => string, s: AppWorkspace) => Ledger,
  ) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form),
      g = (k: string) => String(f.get(k) ?? '');
    setBusy(true);
    try {
      if (await change((s) => ({...s, commissionLedger: fn(s.commissionLedger ?? [], g, s)})))
        form.reset();
    } finally {
      setBusy(false);
    }
  }
  const entry = row?.entry;
  return (
    <>
      {!tripId && (
        <div className="heading">
          <p>ATLAS · COMMERCIAL FINANCE</p>
          <h1 tabIndex={-1}>Commission ledger</h1>
          <div>
            Separate quote estimates, supplier-confirmed net agency commission and recorded
            receipts. Synthetic data only.
          </div>
        </div>
      )}
      <section className="panel">
        <h2>Booking-linked commissions</h2>
        <p>
          Customer collections are not agency commission. Only reservations recorded from an
          approved proposal are included here. Unknown estimates stay unknown.
        </p>
        <div className="journey-metrics">
          <div>
            <small>Known estimates</small>
            <strong>{money(sums.estimated)}</strong>
            <small>{rows.filter((r) => r.estimate === null).length} unknown</small>
          </div>
          <div>
            <small>Confirmed net commission</small>
            <strong>{money(sums.confirmed)}</strong>
          </div>
          <div>
            <small>Recorded commission receipts</small>
            <strong>{money(sums.received)}</strong>
          </div>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Booking',
                  'Supplier',
                  'Estimated net',
                  'Confirmed net',
                  'Received',
                  'Outstanding',
                  'Expected',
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
                <tr key={r.bookingId}>
                  <td>{r.title}</td>
                  <td>{r.supplierName}</td>
                  <td>{money(r.estimate)}</td>
                  <td>{money(r.confirmed)}</td>
                  <td>{money(r.received)}</td>
                  <td>{money(r.outstanding)}</td>
                  <td>{r.expectedAt ?? '—'}</td>
                  <td>{statusLabels[r.status]}</td>
                  <td>
                    <div className="rule-actions">
                      <button className="secondary" onClick={() => setSelected(r.bookingId)}>
                        Review commission
                      </button>
                      {openTrip && (
                        <button className="secondary" onClick={() => openTrip(r.tripId)}>
                          Open trip
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={9}>No linked reservations yet. Record a proposal booking first.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {row && (
          <div className="reservation-record" key={row.bookingId}>
            <h3>{row.title} · commission reconciliation</h3>
            {entry && (
              <p>
                Evidence: {entry.evidence} · {entry.confirmedAt.slice(0, 10)}
                {entry.expectedAt && ' · expected ' + entry.expectedAt}
              </p>
            )}
            {!entry?.receipts.length && !entry?.adjustments?.length && (
              <form
                className="fields"
                onSubmit={(e) =>
                  save(e, (l, g, s) =>
                    confirmCommission(travelOf(s), l, {
                      bookingId: selected,
                      amount: g('amount'),
                      evidence: g('evidence'),
                      expectedAt: g('expectedAt'),
                      at: now(),
                    }),
                  )
                }
              >
                <label>
                  Confirmed net EUR
                  <input
                    name="amount"
                    required
                    defaultValue={row.confirmed === null ? '' : (row.confirmed / 100).toFixed(2)}
                  />
                </label>
                <label>
                  Supplier evidence reference
                  <input name="evidence" required maxLength={500} />
                </label>
                <label>
                  Expected payment date
                  <input type="date" name="expectedAt" />
                </label>
                <button disabled={busy}>Record confirmed commission</button>
              </form>
            )}
            {entry && !entry.reconciled && row.outstanding !== null && row.outstanding > 0 && (
              <form
                className="fields"
                onSubmit={(e) =>
                  save(e, (l, g) =>
                    recordCommissionReceipt(l, {
                      bookingId: selected,
                      amount: g('amount'),
                      reference: g('reference'),
                      at: now(),
                    }),
                  )
                }
              >
                <label>
                  Commission receipt EUR
                  <input name="amount" required />
                </label>
                <label>
                  Commission receipt reference
                  <input name="reference" required maxLength={100} />
                </label>
                <button disabled={busy}>Record commission receipt</button>
              </form>
            )}
            {entry?.receipts.map((r) => (
              <p key={r.reference}>
                {r.reference} · {money(r.amountCents)} · {r.at.slice(0, 10)}
              </p>
            ))}
            {entry?.adjustments?.map((a) => (
              <p key={a.reference}>
                {a.kind === 'adjustment' ? 'Adjustment' : 'Reversal of ' + a.originalReference}{' '}
                {a.reference} · {a.kind === 'adjustment' && a.amountCents > 0 ? '+' : '−'}
                {money(Math.abs(a.amountCents))} · {a.reason}
              </p>
            ))}
            {entry && !entry.reconciled && (
              <details>
                <summary>Adjust or reverse</summary>
                <form
                  className="fields"
                  onSubmit={(e) =>
                    save(e, (l, g) =>
                      recordCommissionAdjustment(l, {
                        bookingId: selected,
                        amount: g('amount'),
                        reference: g('reference'),
                        reason: g('reason'),
                        at: now(),
                      }),
                    )
                  }
                >
                  <label>
                    Adjustment EUR (use - to lower)
                    <input name="amount" required />
                  </label>
                  <label>
                    Adjustment reference
                    <input name="reference" required maxLength={100} />
                  </label>
                  <label>
                    Adjustment reason
                    <input name="reason" required maxLength={500} />
                  </label>
                  <button disabled={busy}>Record commission adjustment</button>
                </form>
                {!!entry.receipts.length && (
                  <form
                    className="fields"
                    onSubmit={(e) =>
                      save(e, (l, g) =>
                        reverseCommissionReceipt(l, {
                          bookingId: selected,
                          amount: g('amount'),
                          reference: g('reference'),
                          originalReference: g('original'),
                          reason: g('reason'),
                          at: now(),
                        }),
                      )
                    }
                  >
                    <label>
                      Receipt to reverse
                      <select name="original" aria-label="Receipt to reverse">
                        {entry.receipts.map((r) => (
                          <option key={r.reference} value={r.reference}>
                            {r.reference} · {money(r.amountCents)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Reversal EUR
                      <input name="amount" required />
                    </label>
                    <label>
                      Reversal reference
                      <input name="reference" required maxLength={100} />
                    </label>
                    <label>
                      Reversal reason
                      <input name="reason" required maxLength={500} />
                    </label>
                    <button disabled={busy}>Record receipt reversal</button>
                  </form>
                )}
              </details>
            )}
            {entry?.reconciled && (
              <p>
                Reconciled with statement {entry.reconciled.statementReference} ·{' '}
                {entry.reconciled.at.slice(0, 10)}
              </p>
            )}
            {entry && !entry.reconciled && row.status === 'received' && (
              <form
                className="fields"
                onSubmit={(e) =>
                  save(e, (l, g) =>
                    reconcileCommission(l, {
                      bookingId: selected,
                      statementReference: g('statementReference'),
                      statement,
                      reviewed,
                      at: now(),
                    }),
                  )
                }
              >
                <p className="small-note">
                  Paste a fictional supplier statement in the comparison box below, check each line,
                  then confirm.
                </p>
                <label>
                  Statement reference
                  <input name="statementReference" required maxLength={100} />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={reviewed}
                    onChange={(e) => setReviewed(e.target.checked)}
                  />
                  I reviewed this statement against the ledger
                </label>
                <button disabled={busy || !reviewed}>Mark commission reconciled</button>
              </form>
            )}
            <p>
              No live settlement, bank transaction, invoice or accounting entry is created.
              Statement comparison is a local review aid, not official accounting.
            </p>
          </div>
        )}
      </section>
      <section className="panel">
        <h2>Compare a supplier statement</h2>
        <p>
          One line per receipt: reference;amount (for example C-1;40,00). Comparison only reads the
          ledger; nothing is saved.
        </p>
        <label>
          Supplier statement lines
          <textarea
            rows={4}
            value={statement}
            onChange={(e) => {
              setStatement(e.target.value);
              setReviewed(false);
            }}
            maxLength={20000}
          />
        </label>
        {comparisonError && <p role="alert">{comparisonError}</p>}
        {comparison && (
          <div className="table-scroll">
            <table aria-label="Statement comparison">
              <thead>
                <tr>
                  {['Line', 'Reference', 'Amount', 'Result'].map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.lines.map((l) => (
                  <tr key={l.line}>
                    <td>{l.line}</td>
                    <td>{l.reference}</td>
                    <td>{money(l.amountCents)}</td>
                    <td>
                      {
                        {
                          matched: 'Matches ledger',
                          'amount-differs': 'Amount differs',
                          'not-in-ledger': 'Not in ledger',
                          invalid: 'Unreadable line',
                        }[l.status]
                      }
                    </td>
                  </tr>
                ))}
                {comparison.missing.map((m) => (
                  <tr key={'m' + m.reference}>
                    <td>—</td>
                    <td>{m.reference}</td>
                    <td>{money(m.amountCents)}</td>
                    <td>In ledger, missing from statement</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
