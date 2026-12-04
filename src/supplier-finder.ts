// "Who should we sell this with?": match a plain request ("family cruise to Norway") against what supplier
// records hold, then order by how much matched, registration, a recorded (not assumed) commission and score.
import type {Supplier} from './demo-model.ts';
import {usableRates} from './supplier-commission.ts';
import {supplierBrands, supplierProducts} from './supplier-filters.ts';

const fold = (v: string) => v.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
// English and Spanish words for the same thing, so either language finds either kind of record.
const synonyms = [
  ['cruise', 'crucero', 'sailing'],
  ['park', 'parque', 'orlando', 'disney'],
  ['hotel', 'resort', 'villa', 'accommodation', 'alojamiento', 'stay'],
  ['tour', 'circuit', 'circuito', 'package', 'paquete'],
  ['activit', 'actividad', 'excursion', 'ticket', 'entrada'],
  ['transfer', 'traslado', 'transport'],
  ['car', 'coche', 'vehic', 'rail', 'tren'],
  ['flight', 'vuelo', 'aereo', 'airline'],
  ['insurance', 'seguro', 'assistance', 'asistencia'],
  ['japan', 'japon'],
  ['norway', 'noruega', 'fjord'],
  ['italy', 'italia', 'rome'],
];
const skip = new Set([
  'a',
  'to',
  'in',
  'the',
  'for',
  'and',
  'with',
  'de',
  'en',
  'por',
  'con',
  'para',
]);

export type Match = {supplier: Supplier; matched: string[]};

export function findSuppliersFor(suppliers: Supplier[], request: string, limit = 5): Match[] {
  const words = fold(request)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !skip.has(w));
  if (!words.length) return [];
  const recorded = (s: Supplier) =>
    usableRates(s).some((r) => !r.id.startsWith('local-assumed-')) ? 1 : 0;
  return suppliers
    .filter((s) => s.kind === 'supplier')
    .map((supplier) => {
      const r = supplier.details?.research;
      const hay = fold(
        [
          supplier.name,
          supplier.category,
          ...supplierBrands(supplier),
          // The catch-all assumed rate says nothing about what the supplier sells.
          ...supplierProducts(supplier).filter((p) => p !== 'All products'),
          ...(r?.destinations ?? []),
          ...(r?.specialties ?? []),
        ].join(' '),
      );
      const tokens = hay.split(/[^a-z0-9]+/);
      const matched = words.filter((word) => {
        const group = synonyms.find((g) => g.some((term) => word.startsWith(term))) ?? [word];
        // Word starts only: "car" must not match "Caribbean" through the middle of another word.
        return group.some((term) =>
          tokens.some((t) =>
            term.length > 3 ? t.startsWith(term) : t === term || t === term + 's',
          ),
        );
      });
      return {supplier, matched};
    })
    .filter((m) => m.matched.length)
    .sort(
      (a, b) =>
        b.matched.length - a.matched.length ||
        Number(b.supplier.registration === 'registered') -
          Number(a.supplier.registration === 'registered') ||
        recorded(b.supplier) - recorded(a.supplier) ||
        (b.supplier.score ?? 0) - (a.supplier.score ?? 0) ||
        a.supplier.name.localeCompare(b.supplier.name),
    )
    .slice(0, limit);
}

/** The supplier chosen in the finder, picked up once by the quote calculator. */
export const QUOTE_SUPPLIER_KEY = 'atlas-quote-supplier';
