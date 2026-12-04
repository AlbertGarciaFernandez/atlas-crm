import {supplierCategories} from './demo-model.ts';
import type {Supplier, Workspace, SupplierRate, SupplierDetails} from './demo-model.ts';
export type AgreementInput = {
  id: string;
  brand: string;
  product: string;
  gross: string;
  base: string;
  paymentTerms: string;
  checkedAt: string;
  reference: string;
  context: string;
  status: 'confirmed' | 'estimated';
};
function clean(s: string, max: number, required = false) {
  const v = s.trim();
  if (v.length > max || (required && !v)) throw Error('Missing or invalid agreement field.');
  return v;
}
function date(s: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
export function addLocalAgreement(
  w: Workspace,
  supplierId: string,
  input: AgreementInput,
): Workspace {
  const supplier = w.suppliers.find((s) => s.id === supplierId && s.kind === 'supplier');
  if (
    !supplier ||
    !input.id.startsWith('local-') ||
    w.suppliers.some((s) => s.details?.rates?.some((r) => r.id === input.id))
  )
    throw Error('Invalid supplier or agreement ID.');
  if (
    !/^\d{1,3}(\.\d{1,2})?$/.test(input.gross) ||
    Number(input.gross) > 100 ||
    !date(input.checkedAt) ||
    !['confirmed', 'estimated'].includes(input.status)
  )
    throw Error('Enter a valid percentage, date and status.');
  const rate: SupplierRate = {
    id: input.id,
    brand: clean(input.brand, 180) || null,
    product: clean(input.product, 180, true),
    gross: Number(input.gross),
    min: null,
    max: null,
    status: input.status,
    sources: [clean(input.reference, 500, true)],
    context: clean(input.context, 1000, true),
    base: clean(input.base, 1000, true),
    paymentTerms: clean(input.paymentTerms, 1000),
    checkedAt: input.checkedAt,
    splitApplies: null,
  };
  const details: SupplierDetails = supplier.details ?? {
    brands: [],
    sourceIds: [],
    pendingFields: [],
    euEligibility: null,
    priority: null,
    commissionRows: 0,
    unknownCommissionRows: 0,
  };
  return {
    ...w,
    suppliers: w.suppliers.map((s) =>
      s.id === supplierId
        ? {
            ...s,
            details: {
              ...details,
              brands: [...new Set([...details.brands, ...(rate.brand ? [rate.brand] : [])])],
              rates: [...(details.rates ?? []), rate],
              commissionRows: Math.max(details.commissionRows, details.rates?.length ?? 0) + 1,
            },
          }
        : s,
    ),
  };
}
export function archiveLocalAgreement(w: Workspace, supplierId: string, rateId: string): Workspace {
  if (
    !rateId.startsWith('local-') ||
    !w.suppliers.some(
      (s) =>
        s.id === supplierId &&
        s.details?.rates?.some((r) => r.id === rateId && r.status !== 'archived'),
    )
  )
    throw Error('Local agreement not found.');
  return {
    ...w,
    suppliers: w.suppliers.map((s) =>
      s.id === supplierId && s.details
        ? {
            ...s,
            details: {
              ...s.details,
              rates: s.details.rates?.map((r) =>
                r.id === rateId ? {...r, status: 'archived'} : r,
              ),
            },
          }
        : s,
    ),
  };
}
const norm = (s: string) => s.normalize('NFKC').trim().toLowerCase();
export type ImportMatch = 'id' | 'alias' | 'name';
export type ImportConflict = {externalId: string; name: string; reason: string};
export type ImportPlanSummary = {
  added: {id: string; name: string}[];
  updated: {
    id: string;
    externalId: string;
    name: string;
    matchedBy: ImportMatch;
    previousName: string | null;
  }[];
  retained: number;
  conflicts: ImportConflict[];
};
/** Resolve every incoming research record against the current workspace without writing anything. */
export function planResearchImport(
  current: Workspace,
  incoming: Workspace,
): {workspace: Workspace; summary: ImportPlanSummary} {
  // The local- rate namespace is reserved for manually entered agreements and never importable.
  for (const s of incoming.suppliers)
    for (const r of s.details?.rates ?? [])
      if (r.id.startsWith('local-')) throw Error('Reserved local agreement ID: ' + r.id);
  const summary: ImportPlanSummary = {added: [], updated: [], retained: 0, conflicts: []};
  const conflict = (s: Supplier, reason: string) => {
    summary.conflicts.push({externalId: s.id, name: s.name, reason});
  };
  const claimed = new Map<string, string>();
  const suppliers: Supplier[] = [];
  for (const s of incoming.suppliers) {
    // Identity resolution: exact id, then previously linked external ids, then a unique same-kind name match.
    // Any ambiguity is a conflict: guessing would either duplicate a supplier or attach evidence to the wrong one.
    const exact = current.suppliers.find((x) => x.id === s.id);
    const linked = exact ? [] : current.suppliers.filter((x) => x.aliases?.includes(s.id));
    const names =
      exact || linked.length
        ? []
        : current.suppliers.filter((x) => norm(x.name) === norm(s.name) && x.kind === s.kind);
    if (linked.length > 1) {
      conflict(
        s,
        `External ID is linked to ${linked.length} existing suppliers (${linked.map((x) => x.id).join(', ')}). Remove the duplicate link before importing.`,
      );
      continue;
    }
    if (names.length > 1) {
      conflict(
        s,
        `${names.length} existing suppliers are named "${s.name}" (${names.map((x) => x.id).join(', ')}). Rename or merge them before importing.`,
      );
      continue;
    }
    const old = exact ?? linked[0] ?? names[0];
    const matchedBy: ImportMatch | null = exact
      ? 'id'
      : linked.length
        ? 'alias'
        : names.length
          ? 'name'
          : null;
    const target = old?.id ?? s.id;
    if (claimed.has(target)) {
      conflict(
        s,
        `Resolves to supplier ${target}, already claimed by external record ${claimed.get(target)}. Keep one record per supplier in the research file.`,
      );
      continue;
    }
    claimed.set(target, s.id);
    const provenance = (by: ImportMatch | 'new') =>
      old?.provenance?.externalId === s.id
        ? {...old.provenance, importedAt: incoming.importedAt}
        : {externalId: s.id, linkedBy: by, importedAt: incoming.importedAt};
    if (!old || !matchedBy) {
      suppliers.push({...s, provenance: provenance('new')});
      summary.added.push({id: s.id, name: s.name});
      continue;
    }
    // A match must never silently reclassify a supplier already linked to local agreements or earlier provenance.
    if (
      s.kind !== old.kind &&
      ((old.details?.rates ?? []).some((r) => r.id.startsWith('local-')) ||
        (old.aliases?.length ?? 0) > 0)
    ) {
      conflict(
        s,
        'Linked supplier changed kind: ' +
          old.id +
          '. Review the research record before importing.',
      );
      continue;
    }
    const local = (old.details?.rates ?? []).filter((r) => r.id.startsWith('local-'));
    const detail = s.details;
    const aliases = [...new Set([...(old.aliases ?? []), ...(s.id !== old.id ? [s.id] : [])])];
    suppliers.push({
      ...s,
      id: old.id,
      ...(aliases.length ? {aliases} : {}),
      provenance: provenance(matchedBy),
      registration:
        old.origin === 'public-name' && old.registration === 'pending_verification'
          ? s.registration
          : old.registration,
      details: detail
        ? {
            ...detail,
            brands: [
              ...new Set([...detail.brands, ...local.flatMap((r) => (r.brand ? [r.brand] : []))]),
            ],
            rates: [...(detail.rates ?? []), ...local],
            commissionRows: detail.commissionRows + local.length,
          }
        : old.details,
    });
    summary.updated.push({
      id: old.id,
      externalId: s.id,
      name: s.name,
      matchedBy,
      previousName: old.name === s.name ? null : old.name,
    });
  }
  // Keep nonmatching records to avoid invalidating existing foreign keys.
  for (const s of current.suppliers)
    if (!claimed.has(s.id)) {
      suppliers.push(s);
      summary.retained++;
    }
  if (new Set(suppliers.map((s) => s.id)).size !== suppliers.length)
    throw Error('Catalog identity collision.');
  return {workspace: {...incoming, suppliers}, summary};
}
/** Apply a research import only when every record resolves unambiguously. */
export function reconcileResearch(current: Workspace, incoming: Workspace): Workspace {
  const {workspace, summary} = planResearchImport(current, incoming);
  if (summary.conflicts.length)
    throw Error(
      'Import blocked, nothing was changed. ' +
        summary.conflicts.map((c) => `${c.name} (${c.externalId}): ${c.reason}`).join(' '),
    );
  return workspace;
}
export function describeImportPlan(s: ImportPlanSummary) {
  const head = `${s.added.length} new, ${s.updated.length} updated, ${s.retained} kept unchanged`;
  if (s.conflicts.length)
    return (
      `${head}; import blocked by ${s.conflicts.length} conflict${s.conflicts.length === 1 ? '' : 's'}: ` +
      s.conflicts.map((c) => `${c.name} (${c.externalId}): ${c.reason}`).join(' ')
    );
  const renamed = s.updated.filter((u) => u.previousName).length;
  return (
    head +
    (renamed ? `; ${renamed} renamed, existing IDs kept` : '') +
    '. Local agreements are kept.'
  );
}
export function findCandidates(suppliers: Supplier[], category: string, query: string) {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  return suppliers.filter((s) => {
    if (
      s.kind !== 'supplier' ||
      s.eligibility === false ||
      (category && !supplierCategories(s).includes(category))
    )
      return false;
    const d = s.details,
      r = d?.research,
      hay = norm(
        [
          s.name,
          s.category,
          ...(d?.brands ?? []),
          ...(r?.products ?? []),
          ...(r?.destinations ?? []),
          ...(r?.specialties ?? []),
          ...(d?.rates ?? [])
            .filter((x) => x.status !== 'archived')
            .flatMap((x) => [x.brand ?? '', x.product]),
        ].join(' '),
      );
    return terms.every((q) => hay.includes(q));
  });
}

/** CAT-02: why a supplier is a candidate, from what evidence and how current it is. Never claims availability. */
export type SpainStatus =
  | 'eligible'
  | 'admitted-market'
  | 'target-only'
  | 'unknown'
  | 'not-eligible';
export type RateStatus = 'current' | 'expired' | 'unscoped' | 'none';
export type CandidateContext = {
  id: string;
  name: string;
  matches: {field: string; value: string}[];
  spain: SpainStatus;
  spainNote: string;
  rate: RateStatus;
  rateNote: string;
  source: string;
  checkedAt: string | null;
};
const spainTerms = ['es', 'spain', 'españa', 'espana'];
const isSpain = (v: string) => spainTerms.includes(norm(v));
export function candidateContext(s: Supplier, query: string, today: string): CandidateContext {
  const terms = norm(query).split(/\s+/).filter(Boolean),
    d = s.details,
    r = d?.research;
  const fields: [string, string[]][] = [
    ['Name', [s.name]],
    ['Brand', d?.brands ?? []],
    [
      'Product',
      [
        ...(r?.products ?? []),
        ...(d?.rates ?? []).filter((x) => x.status !== 'archived').map((x) => x.product),
      ],
    ],
    ['Destination', r?.destinations ?? []],
    ['Specialty', r?.specialties ?? []],
  ];
  const matches = terms.length
    ? fields.flatMap(([field, values]) =>
        values
          .filter((v) => terms.some((t) => norm(v).includes(t)))
          .slice(0, 3)
          .map((value) => ({field, value})),
      )
    : [];
  let spain: SpainStatus, spainNote: string;
  if (s.eligibility === false) {
    spain = 'not-eligible';
    spainNote = 'Explicitly recorded as not eligible for Spain.';
  } else if (s.eligibility === true) {
    spain = 'eligible';
    spainNote = 'Spain eligibility recorded in research.';
  } else if ((r?.markets ?? []).some(isSpain)) {
    spain = 'admitted-market';
    spainNote = 'Spain listed as an admitted market; agency eligibility not confirmed.';
  } else if ((r?.directoryMarkets ?? []).some(isSpain)) {
    spain = 'target-only';
    spainNote = 'Spain appears as a target or directory market only. That is not a confirmation.';
  } else {
    spain = 'unknown';
    spainNote = 'Spain eligibility unknown: kept as a candidate, not treated as confirmed.';
  }
  const live = (d?.rates ?? []).filter((x) => x.status === 'confirmed' && x.gross !== null);
  const scoped = live.filter((x) => x.scope),
    current = scoped.filter((x) => x.scope!.bookUntil >= today);
  let rate: RateStatus, rateNote: string;
  if (current.length) {
    rate = 'current';
    rateNote = `${current.length} confirmed rule(s) valid for booking until ${current
      .map((x) => x.scope!.bookUntil)
      .sort()
      .at(-1)}.`;
  } else if (scoped.length) {
    rate = 'expired';
    rateNote = `Confirmed rule(s) expired on ${scoped
      .map((x) => x.scope!.bookUntil)
      .sort()
      .at(-1)}. Renew before relying on them.`;
  } else if (live.length) {
    rate = 'unscoped';
    rateNote = 'Confirmed rate without market, product or date scope: check terms manually.';
  } else {
    rate = 'none';
    rateNote = 'No confirmed commission rate on record.';
  }
  const sources = r?.sources ?? [];
  return {
    id: s.id,
    name: s.name,
    matches,
    spain,
    spainNote,
    rate,
    rateNote,
    source: sources.length
      ? sources
          .map((x) => x.title)
          .slice(0, 2)
          .join(' · ')
      : s.origin === 'public-name'
        ? 'Public supplier name only'
        : s.origin === 'example'
          ? 'Fictional example'
          : 'Local research',
    checkedAt: r?.checkedAt || null,
  };
}
/** Suppliers hidden only because research explicitly says they are not eligible. Unknown is never hidden. */
export function excludedCandidates(suppliers: Supplier[], category: string, query: string) {
  return findCandidates(
    suppliers.map((s) => (s.eligibility === false ? {...s, eligibility: null} : s)),
    category,
    query,
  ).filter((s) => suppliers.find((x) => x.id === s.id)?.eligibility === false);
}
