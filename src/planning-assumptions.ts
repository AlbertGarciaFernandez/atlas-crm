// Fills the gaps in the directory with planning figures the agency asks for explicitly: a commission between
// 10 and 16 % and a score. They are stored as local estimates, say that the supplier never published or agreed
// them, never replace a recorded value and never make a supplier a partner.
import type {Supplier, SupplierDetails, SupplierRate, Workspace} from './demo-model.ts';
import {usableRates} from './supplier-commission.ts';

export const ASSUMED_PREFIX = 'local-assumed-';
export const isAssumedRate = (r: SupplierRate) => r.id.startsWith(ASSUMED_PREFIX);

// Stable per supplier, so pressing again after a reimport gives the same figures.
function pick(seed: string, low: number, high: number) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return low + ((h >>> 0) % (high - low + 1));
}

export function fillPlanningAssumptions(
  w: Workspace,
  today: string,
): {workspace: Workspace; rates: number; scores: number} {
  let rates = 0,
    scores = 0;
  const suppliers = w.suppliers.map((s): Supplier => {
    if (s.kind !== 'supplier') return s;
    let next = s;
    if (s.score === null) {
      scores++;
      next = {...next, score: pick('score:' + s.id, 60, 95)};
    }
    const id = ASSUMED_PREFIX + s.id;
    if (usableRates(s).length || s.details?.rates?.some((r) => r.id === id)) return next;
    rates++;
    const details: SupplierDetails = s.details ?? {
      brands: [],
      sourceIds: [],
      pendingFields: [],
      euEligibility: null,
      priority: null,
      commissionRows: 0,
      unknownCommissionRows: 0,
    };
    const rate: SupplierRate = {
      id,
      brand: null,
      product: 'All products',
      gross: pick('rate:' + s.id, 10, 16),
      min: null,
      max: null,
      status: 'estimated',
      sources: ['Agency planning assumption'],
      context: 'Planning assumption: not published or agreed by the supplier.',
      base: 'To be confirmed',
      paymentTerms: '',
      checkedAt: today,
      splitApplies: null,
    };
    return {
      ...next,
      details: {
        ...details,
        rates: [...(details.rates ?? []), rate],
        commissionRows: details.commissionRows + 1,
      },
    };
  });
  return {workspace: {...w, suppliers}, rates, scores};
}
