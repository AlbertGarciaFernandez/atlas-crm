import {useState, type FormEvent} from 'react';
import {localDate} from '../src/dates.ts';
import {setRateScope, renewalQueue, type RateScope} from '../src/rate-rules.ts';
import {commissionRows} from '../src/commission-ledger.ts';
import {travelOf, type AppWorkspace} from './workspace.ts';
import type {Supplier, SupplierRate} from '../src/demo-model.ts';
const today = () => localDate();
const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
export function RateScopeEditor({
  supplier,
  rate,
  change,
}: {
  supplier: Supplier;
  rate: SupplierRate;
  change: (fn: (s: AppWorkspace) => AppWorkspace) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  if (rate.scope)
    return (
      <p>
        Structured rule · {rate.scope.market} · {rate.scope.priority} · {rate.scope.bookFrom}–
        {rate.scope.bookUntil} · {rate.scope.share}% retained · {rate.scope.base} base
      </p>
    );
  if (!rate.id.startsWith('local-') || rate.status !== 'confirmed' || rate.gross === null)
    return null;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      g = (k: string) => String(f.get(k) ?? '');
    setBusy(true);
    try {
      if (
        await change((s) => ({
          ...s,
          ...setRateScope(s, supplier.id, rate.id, {
            market: g('market'),
            brand: rate.brand ?? '',
            product: rate.product,
            bookFrom: g('bf'),
            bookUntil: g('bu'),
            travelFrom: g('tf'),
            travelUntil: g('tu'),
            priority: g('priority') as RateScope['priority'],
            share: g('share'),
            base: g('base') as RateScope['base'],
          }),
        }))
      )
        setOpen(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="secondary" onClick={() => setOpen(!open)}>
        {open ? 'Close rule editor' : 'Define applicability rule'}
      </button>
      {open && (
        <form className="rate-scope-form" onSubmit={save}>
          <label>
            Market
            <input name="market" defaultValue="ES" maxLength={2} required />
          </label>
          <label>
            Booking from
            <input type="date" name="bf" required />
          </label>
          <label>
            Booking until
            <input type="date" name="bu" required />
          </label>
          <label>
            Travel from
            <input type="date" name="tf" required />
          </label>
          <label>
            Travel until
            <input type="date" name="tu" required />
          </label>
          <label>
            Rule priority
            <select name="priority" aria-label="Rule priority">
              <option value="standard">Standard</option>
              <option value="promotion">Promotion</option>
              <option value="exception">Exception</option>
            </select>
          </label>
          <label>
            Atlas retained share %<input name="share" required />
          </label>
          <label>
            Commission base
            <select name="base" aria-label="Commission base">
              <option value="manual">Enter verified amount</option>
              <option value="fare">Fare excluding noncommissionable items</option>
              <option value="total">Entire customer total</option>
            </select>
          </label>
          <button disabled={busy}>Save applicability rule</button>
        </form>
      )}
    </>
  );
}
export function SupplierPerformance({state}: {state: AppWorkspace}) {
  const [date, setDate] = useState(today()),
    travel = travelOf(state),
    rows = commissionRows(travel, state.commercialLinks ?? [], state.commissionLedger ?? []);
  const groups = [
    ...new Set(travel.bookings.flatMap((b) => (b.supplierId ? [b.supplierId] : []))),
  ].map((id) => {
    const b = travel.bookings.filter((b) => b.supplierId === id),
      r = rows.filter((x) => b.some((y) => y.id === x.bookingId));
    const confirmed = r.filter((x) => x.confirmed !== null),
      received = confirmed.reduce((n, x) => n + x.received, 0);
    return {
      id,
      name: b[0]?.supplierName ?? state.suppliers.find((s) => s.id === id)?.name ?? id,
      count: b.length,
      value: b.reduce((n, x) => n + x.total, 0),
      confirmed: confirmed.reduce((n, x) => n + (x.confirmed ?? 0), 0),
      received,
      unknown: r.filter((x) => x.confirmed === null).length,
    };
  });
  return (
    <>
      <section className="panel">
        <h2>Supplier performance</h2>
        <p>
          Recorded booking value and commission receipts are separate. Missing confirmed commissions
          are not treated as earned income.
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Supplier',
                  'Bookings',
                  'Booking value',
                  'Known confirmed net',
                  'Received',
                  'Unconfirmed',
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.id}>
                  <td>{g.name}</td>
                  <td>{g.count}</td>
                  <td>{money(g.value)}</td>
                  <td>{money(g.confirmed)}</td>
                  <td>{money(g.received)}</td>
                  <td>{g.unknown}</td>
                </tr>
              ))}
              {!groups.length && (
                <tr>
                  <td colSpan={6}>No supplier-linked bookings recorded.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <h2>Agreement renewal queue</h2>
        <label>
          Review reference date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {renewalQueue(state, date || today()).map((r) => (
          <div className="customer-trip" key={r.rateId}>
            <strong>
              {r.supplier} · {r.product}
            </strong>
            <small>
              {r.until} · {r.status}
            </small>
          </div>
        ))}
        {!renewalQueue(state, date || today()).length && (
          <p>No structured agreements expiring in the next 30 days.</p>
        )}
      </section>
    </>
  );
}
