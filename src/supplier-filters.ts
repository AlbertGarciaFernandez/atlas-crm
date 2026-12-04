// MOD-02 · Directory filters over what a supplier record holds. Nothing is inferred: a supplier without
// brands, products, markets or terms simply does not match a filter on them.
import type {Supplier} from './demo-model.ts';

export type CommissionFilter = 'all' | 'recorded' | 'none';
export type TermsFilter = {
  brand: string;
  product: string;
  market: string;
  commission: CommissionFilter;
};
export const noTermsFilter: TermsFilter = {brand: '', product: '', market: '', commission: 'all'};

const fold = (v: string) => v.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
export const supplierBrands = (s: Supplier) => [
  ...(s.details?.brands ?? []),
  ...(s.details?.rates ?? []).flatMap((r) => (r.brand ? [r.brand] : [])),
];
export const supplierProducts = (s: Supplier) => [
  ...(s.details?.research?.products ?? []),
  ...(s.details?.rates ?? []).map((r) => r.product),
];
export const supplierMarkets = (s: Supplier) => [
  ...(s.details?.research?.markets ?? []),
  ...(s.details?.rates ?? []).flatMap((r) => (r.scope ? [r.scope.market] : [])),
];
export const hasCommissionTerms = (s: Supplier) =>
  (s.details?.rates ?? []).some((r) => r.gross !== null || r.min !== null || r.max !== null);

export function matchesTerms(s: Supplier, f: TermsFilter): boolean {
  const has = (values: string[], q: string) => !q || values.some((v) => fold(v).includes(fold(q)));
  return (
    has(supplierBrands(s), f.brand) &&
    has(supplierProducts(s), f.product) &&
    has(supplierMarkets(s), f.market) &&
    (f.commission === 'all' || hasCommissionTerms(s) === (f.commission === 'recorded'))
  );
}
