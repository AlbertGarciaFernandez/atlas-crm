import {suggestRate, type RateContext} from './rate-rules.ts';
import {exampleQuote, type Workspace, type SupplierRate} from './demo-model.ts';
import {basisPointsOf, basisPointsText, parseEurCents, parsePercentBasisPoints} from './money.ts';
export type SourcingOption = {
  terms?: {
    cancellation: 'unknown' | 'refundable' | 'nonrefundable';
    deposit: string;
    paymentTerms: string;
  };
  supplierId: string;
  rateId: string;
  price: string;
  base: string;
  share: string;
  manualGross: string;
  comparable: boolean;
};
/** How a row's commission was established; only an applicable scoped agreement counts as contractual. */
export type CommercialBasis = 'agreement' | 'research' | 'manual' | 'unknown';
/** The rate record exactly as it was when the comparison was made. */
export type RateSnapshot = Pick<
  SupplierRate,
  | 'id'
  | 'brand'
  | 'product'
  | 'gross'
  | 'status'
  | 'sources'
  | 'context'
  | 'base'
  | 'paymentTerms'
  | 'checkedAt'
> & {scope: SupplierRate['scope'] | null};
export type SourcingRow = {
  basis: CommercialBasis;
  rate: RateSnapshot | null;
  manualGrossBp: number | null;
  baseCents: string;
  shareBp: number;
  context: RateContext | null;
  terms?: {cancellation: string; depositCents: string | null; paymentTerms: string};
  supplierId: string;
  name: string;
  rateLabel: string;
  status: string;
  sourceIds: string[];
  priceCents: string;
  grossCents: string | null;
  netCents: string | null;
  withinBudget: boolean;
  comparable: boolean;
  warnings: string[];
  highestEstimate: boolean;
  lowestPrice: boolean;
};
const rateValue = (r: SupplierRate) =>
  r.gross !== null && ['confirmed', 'estimated'].includes(r.status) ? r.gross : null;
const label = (r: SupplierRate) =>
  [r.brand, r.product].filter(Boolean).join(' · ') || 'Supplier rate';
export function compareSourcing(
  w: Workspace,
  options: SourcingOption[],
  budget: string,
  context?: RateContext,
): SourcingRow[] {
  if (
    options.length < 2 ||
    options.length > 5 ||
    new Set(options.map((x) => x.supplierId)).size !== options.length
  )
    throw Error('Compare 2–5 distinct suppliers.');
  const cap = BigInt(parseEurCents(budget, {positive: true}));
  const rows: SourcingRow[] = options.map((o) => {
    const s = w.suppliers.find((x) => x.id === o.supplierId && x.kind === 'supplier');
    if (!s) throw Error('Select an operational supplier.');
    const r = o.rateId ? s.details?.rates?.find((x) => x.id === o.rateId) : undefined;
    if (o.rateId && (!r || r.status === 'archived'))
      throw Error('Selected commission record is no longer available.');
    if (r?.scope) {
      if (!context || suggestRate(s, context).rate?.id !== r.id)
        throw Error('Structured agreement is not the unique applicable rate for this quote.');
      if (
        parsePercentBasisPoints(o.share) !== parsePercentBasisPoints(r.scope.share) ||
        (r.scope.base === 'total' && parseEurCents(o.base) !== parseEurCents(o.price))
      )
        throw Error('Retained share or commission base conflicts with the structured agreement.');
    }
    if (r && o.manualGross.trim())
      throw Error('Choose a research rate or a manual estimate, not both.');
    const gross = r ? rateValue(r) : null;
    // A stored rate finer than a basis point stays as evidence; it is never rounded into a calculation.
    const grossBp = gross === null ? null : basisPointsOf(gross);
    const rate = r ? (grossBp === null ? '' : basisPointsText(grossBp)) : o.manualGross;
    const result = exampleQuote(o.price, o.base, rate, o.share);
    const warnings: string[] = [];
    let terms: SourcingRow['terms'];
    if (o.terms) {
      const d = o.terms.deposit.trim() ? BigInt(parseEurCents(o.terms.deposit)) : null;
      if (d !== null && d > result.priceCents) throw Error('Deposit cannot exceed quote price.');
      if (
        !['unknown', 'refundable', 'nonrefundable'].includes(o.terms.cancellation) ||
        o.terms.paymentTerms.length > 1000
      )
        throw Error('Invalid quote conditions.');
      terms = {
        cancellation: o.terms.cancellation,
        depositCents: d?.toString() ?? null,
        paymentTerms: o.terms.paymentTerms.trim(),
      };
      if (terms.cancellation === 'unknown' || d === null)
        warnings.push('Cancellation or deposit terms need confirmation.');
    }
    if (s.eligibility !== true)
      warnings.push(
        s.eligibility === false
          ? 'Spain eligibility marked negative.'
          : 'Spain eligibility not independently verified.',
      );
    if (s.registration !== 'registered') warnings.push('Registration not confirmed.');
    if (gross !== null && grossBp === null)
      warnings.push(
        `Research rate ${gross}% is finer than a basis point; it is kept as evidence and not applied. Enter a reviewed manual estimate if needed.`,
      );
    if (r)
      warnings.push(
        'Research rate: ' + r.status + '. Verify itinerary, dates, terms and commissionable base.',
      );
    else if (rate.trim()) warnings.push('Manually entered illustrative estimate.');
    if (!rate.trim())
      warnings.push('Commission unknown; ranges are not converted to a point estimate.');
    if (!o.comparable) warnings.push('Route, dates and cabin/service equivalence not confirmed.');
    const snapshot: RateSnapshot | null = r
      ? {
          id: r.id,
          brand: r.brand,
          product: r.product,
          gross: r.gross,
          status: r.status,
          sources: [...r.sources],
          context: r.context,
          base: r.base,
          paymentTerms: r.paymentTerms,
          checkedAt: r.checkedAt,
          scope: r.scope ? {...r.scope} : null,
        }
      : null;
    const basis: CommercialBasis = r
      ? r.scope && r.status === 'confirmed' && grossBp !== null
        ? 'agreement'
        : 'research'
      : o.manualGross.trim()
        ? 'manual'
        : 'unknown';
    return {
      basis,
      rate: snapshot,
      manualGrossBp: !r && o.manualGross.trim() ? parsePercentBasisPoints(o.manualGross) : null,
      baseCents: String(parseEurCents(o.base)),
      shareBp: parsePercentBasisPoints(o.share),
      context: context ? {...context} : null,
      ...(terms ? {terms} : {}),
      supplierId: s.id,
      name: s.name,
      rateLabel: r ? label(r) : rate.trim() ? 'Manual estimate' : 'Unknown',
      status: r?.status ?? (rate.trim() ? 'manual-estimate' : 'unknown'),
      sourceIds: r?.sources ?? [],
      priceCents: result.priceCents.toString(),
      grossCents: result.grossCents?.toString() ?? null,
      netCents: result.netCents?.toString() ?? null,
      withinBudget: result.priceCents <= cap,
      comparable: o.comparable && s.eligibility !== false,
      warnings,
      highestEstimate: false,
      lowestPrice: false,
    };
  });
  const eligible = rows.filter((r) => r.comparable && r.withinBudget),
    net = eligible.filter((r) => r.netCents !== null);
  const max = net.reduce<bigint | null>(
    (a, r) => (a === null || BigInt(r.netCents!) > a ? BigInt(r.netCents!) : a),
    null,
  );
  const min = eligible.reduce<bigint | null>(
    (a, r) => (a === null || BigInt(r.priceCents) < a ? BigInt(r.priceCents) : a),
    null,
  );
  return rows.map((r) => ({
    ...r,
    highestEstimate:
      r.comparable &&
      r.withinBudget &&
      max !== null &&
      r.netCents !== null &&
      BigInt(r.netCents) === max,
    lowestPrice: r.comparable && r.withinBudget && min !== null && BigInt(r.priceCents) === min,
  }));
}
export function eurString(cents: string) {
  const c = BigInt(cents);
  return (c / 100n).toString() + '.' + (c % 100n).toString().padStart(2, '0');
}

export type SourcingAlternative = Pick<
  SourcingRow,
  | 'supplierId'
  | 'name'
  | 'basis'
  | 'rate'
  | 'priceCents'
  | 'netCents'
  | 'comparable'
  | 'withinBudget'
>;
/** Everything needed to reconstruct why a quote was chosen, frozen at the moment of selection. */
export type SourcingSelection = Pick<
  SourcingRow,
  | 'supplierId'
  | 'name'
  | 'basis'
  | 'rate'
  | 'manualGrossBp'
  | 'priceCents'
  | 'baseCents'
  | 'shareBp'
  | 'grossCents'
  | 'netCents'
  | 'terms'
  | 'warnings'
  | 'sourceIds'
> & {
  context: RateContext | null;
  budgetCents: string;
  reason: string;
  alternatives: SourcingAlternative[];
};
export type SelectSourcingInput = {
  options: SourcingOption[];
  budget: string;
  context?: RateContext;
  reviewed: SourcingRow[];
  supplierId: string;
  reason: string;
  approved: boolean;
};
/**
 * Re-run the comparison against the current workspace and freeze the chosen option.
 * Any difference from what the person reviewed (inputs, rate evidence, context) requires a new review.
 */
export function selectSourcingOption(
  w: Workspace,
  input: SelectSourcingInput,
): {row: SourcingRow; selection: SourcingSelection} {
  if (input.approved !== true)
    throw Error('Confirm that you reviewed the quote, commission terms and customer suitability.');
  const reason = input.reason.trim();
  if (!reason || reason.length > 500)
    throw Error('Record a decision reason (up to 500 characters).');
  const actual = compareSourcing(w, input.options, input.budget, input.context);
  if (JSON.stringify(actual) !== JSON.stringify(input.reviewed))
    throw Error('Comparison changed. Review again.');
  const row = actual.find((r) => r.supplierId === input.supplierId);
  if (!row?.comparable || !row.withinBudget)
    throw Error('Choose a comparable option within budget.');
  const alternatives = actual
    .filter((r) => r !== row)
    .map(({supplierId, name, basis, rate, priceCents, netCents, comparable, withinBudget}) => ({
      supplierId,
      name,
      basis,
      rate,
      priceCents,
      netCents,
      comparable,
      withinBudget,
    }));
  const {
    supplierId,
    name,
    basis,
    rate,
    manualGrossBp,
    priceCents,
    baseCents,
    shareBp,
    grossCents,
    netCents,
    terms,
    warnings,
    sourceIds,
    context,
  } = row;
  return {
    row,
    selection: {
      supplierId,
      name,
      basis,
      rate,
      manualGrossBp,
      priceCents,
      baseCents,
      shareBp,
      grossCents,
      netCents,
      ...(terms ? {terms} : {}),
      warnings,
      sourceIds,
      context,
      budgetCents: String(parseEurCents(input.budget, {positive: true})),
      reason,
      alternatives,
    },
  };
}
