import {useState, type FormEvent} from 'react';
import {setRateScope, type RateScope} from '../src/rate-rules.ts';
import type {AppWorkspace} from './workspace.ts';
import type {Supplier, SupplierRate} from '../src/demo-model.ts';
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
