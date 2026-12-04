// One reading of a supplier's recorded commission, shared by the directory, the calculator and sourcing.
// Published ranges stay ranges: they are never turned into a single figure.
import type {Supplier, SupplierRate} from './demo-model.ts';

export const usableRates = (s: Supplier): SupplierRate[] =>
  (s.details?.rates ?? []).filter(
    (r) => r.status !== 'archived' && (r.gross !== null || r.min !== null || r.max !== null),
  );
export const rateName = (r: SupplierRate) =>
  [r.brand, r.product].filter(Boolean).join(' · ') || 'General';
export function rateFigure(r: SupplierRate): string {
  if (r.gross !== null) return `${r.gross}%`;
  return r.min !== null && r.max !== null ? `${r.min}–${r.max}%` : `${r.min ?? r.max}%`;
}
export function commissionSummary(s: Supplier): string {
  const values = usableRates(s).flatMap((r) =>
    r.gross !== null ? [r.gross] : [r.min, r.max].filter((v): v is number => v !== null),
  );
  if (!values.length) return '';
  const low = Math.min(...values),
    high = Math.max(...values);
  const text = low === high ? `${low}%` : `${low}–${high}%`;
  // Marked wherever it is shown, so an assumption is never read as the supplier's figure.
  return usableRates(s).every((r) => r.id.startsWith('local-assumed-')) ? text + ' est.' : text;
}
/** Directory order: registered first, then those with a recorded commission, then research score. */
export function rankSuppliers(rows: Supplier[]): Supplier[] {
  const key = (s: Supplier) =>
    (s.registration === 'registered' ? 2000 : 0) +
    (commissionSummary(s) ? 1000 : 0) +
    (s.score ?? 0);
  return [...rows].sort((a, b) => key(b) - key(a) || a.name.localeCompare(b.name));
}
