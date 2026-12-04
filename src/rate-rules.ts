import type {Supplier, Workspace} from './demo-model.ts';
export type RateScope = {
  market: string;
  brand: string;
  product: string;
  bookFrom: string;
  bookUntil: string;
  travelFrom: string;
  travelUntil: string;
  priority: 'standard' | 'promotion' | 'exception';
  share: string;
  base: 'fare' | 'total' | 'manual';
};
export type RateContext = {
  market: string;
  brand: string;
  product: string;
  bookingDate: string;
  travelDate: string;
};
const norm = (v: string) => v.normalize('NFKC').trim().toLowerCase();
const date = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export function validateRateScope(s: RateScope): RateScope {
  const market = s.market.trim().toUpperCase(),
    brand = s.brand.trim(),
    product = s.product.trim();
  if (
    !/^[A-Z]{2}$/.test(market) ||
    brand.length > 180 ||
    !product ||
    product.length > 180 ||
    ![s.bookFrom, s.bookUntil, s.travelFrom, s.travelUntil].every(date) ||
    s.bookFrom > s.bookUntil ||
    s.travelFrom > s.travelUntil ||
    !['standard', 'promotion', 'exception'].includes(s.priority) ||
    !['fare', 'total', 'manual'].includes(s.base) ||
    !/^\d{1,3}(\.\d{1,2})?$/.test(s.share) ||
    Number(s.share) > 100
  )
    throw Error('Invalid structured agreement scope.');
  return {...s, market, brand, product};
}
export function suggestRate(s: Supplier, c: RateContext) {
  if (
    !date(c.bookingDate) ||
    !date(c.travelDate) ||
    !c.product.trim() ||
    !/^[A-Z]{2}$/.test(c.market)
  )
    return {status: 'missing-context' as const, rate: null, candidates: []};
  const matches = (s.details?.rates ?? []).filter((r) => {
    if (!r.scope || r.status !== 'confirmed' || r.gross === null) return false;
    const a = r.scope;
    return (
      a.market === c.market &&
      (!a.brand || norm(a.brand) === norm(c.brand)) &&
      norm(a.product) === norm(c.product) &&
      c.bookingDate >= a.bookFrom &&
      c.bookingDate <= a.bookUntil &&
      c.travelDate >= a.travelFrom &&
      c.travelDate <= a.travelUntil
    );
  });
  const score = (r: (typeof matches)[number]) =>
    ({standard: 0, promotion: 10, exception: 20})[r.scope!.priority] + (r.scope!.brand ? 1 : 0);
  const max = Math.max(-1, ...matches.map(score)),
    top = matches.filter((r) => score(r) === max);
  return {
    status:
      top.length === 1
        ? ('matched' as const)
        : top.length
          ? ('ambiguous' as const)
          : ('no-match' as const),
    rate: top.length === 1 ? top[0] : null,
    candidates: top.map((r) => r.id),
  };
}
export function setRateScope(
  w: Workspace,
  supplierId: string,
  rateId: string,
  scope: RateScope,
): Workspace {
  const s = w.suppliers.find((s) => s.id === supplierId),
    r = s?.details?.rates?.find((r) => r.id === rateId);
  if (!r || !r.id.startsWith('local-') || r.status !== 'confirmed' || r.gross === null || r.scope)
    throw Error(
      'Only a confirmed local rate without a structured scope can receive one. Archive and create a new rate to revise it.',
    );
  const v = validateRateScope(scope);
  if (norm(v.brand) !== norm(r.brand ?? '') || norm(v.product) !== norm(r.product))
    throw Error('Scope must use the recorded brand and product.');
  return {
    ...w,
    suppliers: w.suppliers.map((s) =>
      s.id === supplierId && s.details
        ? {
            ...s,
            details: {
              ...s.details,
              rates: s.details.rates?.map((r) => (r.id === rateId ? {...r, scope: v} : r)),
            },
          }
        : s,
    ),
  };
}
export function renewalQueue(w: Workspace, today: string, days = 30) {
  if (!date(today)) throw Error('Invalid renewal date.');
  const end = new Date(Date.parse(today) + days * 86400000).toISOString().slice(0, 10);
  return w.suppliers
    .flatMap((s) =>
      (s.details?.rates ?? [])
        .filter((r) => r.status === 'confirmed' && r.scope && r.scope.bookUntil <= end)
        .map((r) => ({
          supplier: s.name,
          rateId: r.id,
          product: r.product,
          until: r.scope!.bookUntil,
          status: r.scope!.bookUntil < today ? 'expired' : 'renewal due',
        })),
    )
    .sort((a, b) => a.until.localeCompare(b.until));
}
