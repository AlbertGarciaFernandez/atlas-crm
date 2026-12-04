// MOD-02 · Partner suppliers: the ones the agency has an agreement with or has booked. One row per supplier
// with its current agreement terms, renewal state, booking value and commission still to collect. The public
// directory has no terms of its own, so it never appears here unless the agency records an agreement or a booking.
import {commissionRows, type CommissionRecord, type EstimateLink} from './commission-ledger.ts';
import type {Supplier, SupplierRate} from './demo-model.ts';
import {isAssumedRate} from './planning-assumptions.ts';
import type {Travel} from './travel.ts';

export type PartnerAgreement = {
  product: string;
  grossPct: number | null;
  sharePct: number | null;
  /** gross × share, the agency's net percentage of the commissionable amount. */
  netPct: number | null;
  until: string | null;
  state: 'current' | 'renewal due' | 'expired' | 'unsigned';
  reference: string;
  paymentTerms: string;
};
export type PartnerRow = {
  id: string;
  name: string;
  category: string;
  agreements: PartnerAgreement[];
  bookings: number;
  bookingValueCents: number;
  toCollectCents: number;
};

const addDays = (day: string, n: number) =>
  new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

function agreementOf(r: SupplierRate, today: string, renewalDays: number): PartnerAgreement {
  const until = r.scope?.bookUntil ?? null,
    share = r.scope ? Number(r.scope.share) : null;
  const state: PartnerAgreement['state'] =
    r.status !== 'confirmed' || !r.scope
      ? 'unsigned'
      : until! < today
        ? 'expired'
        : until! <= addDays(today, renewalDays)
          ? 'renewal due'
          : 'current';
  return {
    product: r.product,
    grossPct: r.gross,
    sharePct: share,
    netPct: r.gross !== null && share !== null ? Math.round(r.gross * share) / 100 : null,
    until,
    state,
    reference: r.sources[0] ?? '',
    paymentTerms: r.paymentTerms,
  };
}

export function partnerSuppliers(
  src: {
    suppliers: Supplier[];
    travel: Travel;
    commercialLinks?: EstimateLink[];
    commissionLedger?: CommissionRecord[];
  },
  today: string,
  renewalDays = 30,
): PartnerRow[] {
  const rows = commissionRows(src.travel, src.commercialLinks ?? [], src.commissionLedger ?? []);
  return src.suppliers
    .filter(
      (s) =>
        s.kind === 'supplier' &&
        (s.details?.rates?.some((r) => !isAssumedRate(r)) ||
          src.travel.bookings.some((b) => b.supplierId === s.id)),
    )
    .map((s) => {
      const bookings = src.travel.bookings.filter((b) => b.supplierId === s.id);
      return {
        id: s.id,
        name: s.name,
        category: s.category,
        agreements: (s.details?.rates ?? [])
          .filter((r) => !isAssumedRate(r))
          .map((r) => agreementOf(r, today, renewalDays)),
        bookings: bookings.length,
        bookingValueCents: bookings.reduce((n, b) => n + b.total, 0),
        toCollectCents: rows
          .filter((r) => bookings.some((b) => b.id === r.bookingId))
          .reduce((n, r) => n + (r.outstanding && r.outstanding > 0 ? r.outstanding : 0), 0),
      };
    })
    .sort((a, b) => b.bookingValueCents - a.bookingValueCents || a.name.localeCompare(b.name));
}
