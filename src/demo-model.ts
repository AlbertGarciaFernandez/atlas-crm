import type {RateScope} from './rate-rules.ts';
import {publicResearchNames} from './public-research.ts';
import {validateCatalog, auditCatalog, type Registration} from './catalog.ts';
import {calculateCommission} from './pricing.ts';
import {parseEurCents, parsePercentBasisPoints} from './money.ts';
import {runWorkflow} from './workflow.ts';

export type SupplierRate = {
  scope?: RateScope;
  id: string;
  brand: string | null;
  product: string;
  gross: number | null;
  min: number | null;
  max: number | null;
  status: string;
  sources: string[];
  context: string;
  base: string;
  paymentTerms: string;
  checkedAt: string;
  splitApplies: boolean | null;
};
export type SupplierResearch = {
  description: string;
  products: string[];
  specialties: string[];
  destinations: string[];
  markets: string[];
  directoryMarkets: string[];
  website: string;
  agentPortal: string;
  registrationUrl: string;
  requirements: string[];
  eligibilityNotes: string;
  benefits: string[];
  training: string[];
  advantages: string[];
  disadvantages: string[];
  checkedAt: string;
  confidence: string;
  sources: {id: string; title: string; url: string; type: string; checkedAt: string}[];
};
export type SupplierDetails = {
  categoryNames?: string[];
  rates?: SupplierRate[];
  research?: SupplierResearch;
  brands: string[];
  sourceIds: string[];
  pendingFields: string[];
  euEligibility: boolean | null;
  priority: string | null;
  commissionRows: number;
  unknownCommissionRows: number;
};
/** aliases stores the external catalog ids already linked to a local record, so authorized reimports keep supplier identity across renames. */
export type Supplier = {
  details?: SupplierDetails;
  id: string;
  name: string;
  category: string;
  registration: Registration;
  eligibility: boolean | null;
  score: number | null;
  kind: 'supplier' | 'resource';
  origin: 'public-name' | 'local-research' | 'example';
  aliases?: string[];
  provenance?: SupplierProvenance;
};
/** Which external research record a supplier was last imported from and how it was first linked. */
export type SupplierProvenance = {
  externalId: string;
  linkedBy: 'id' | 'alias' | 'name' | 'new';
  importedAt: string | null;
};
export type Workspace = {
  version: 1;
  suppliers: Supplier[];
  importedAt: string | null;
  coverage: boolean | null;
};
export function seedWorkspace(): Workspace {
  return {
    version: 1,
    importedAt: null,
    coverage: null,
    suppliers: publicResearchNames.map((r) => ({
      ...r,
      registration: 'pending_verification',
      eligibility: null,
      score: null,
      kind: 'supplier',
      origin: 'public-name',
    })),
  };
}
export function importResearch(
  input: unknown,
  now: string,
): {workspace: Workspace; report: ReturnType<typeof auditCatalog>} {
  const c = validateCatalog(input);
  const categories = new Map(c.categories.map((x) => [x.category_id, x.name]));
  const brands = new Map(c.brands.map((x) => [x.brand_id, x.name]));
  const safe = (v: unknown) => (typeof v === 'string' ? v.slice(0, 2000) : '');
  const list = (v: unknown) =>
    Array.isArray(v)
      ? v
          .filter((x): x is string => typeof x === 'string')
          .slice(0, 200)
          .map(safe)
      : [];
  const sources = new Map(c.sources.map((x) => [x.source_id, x]));
  return {
    report: auditCatalog(c),
    workspace: {
      version: 1,
      importedAt: now,
      coverage: c.coverage.full_catalog_verified,
      suppliers: c.catalog.map((r) => ({
        id: r.research_id,
        name: r.research.official_name,
        category: r.research.category_ids.map((id) => categories.get(id)!).join(', '),
        registration: r.registration.status,
        eligibility: r.research.spain_eligible,
        score: r.recommendation.score,
        kind: r.disposition === 'research_only' ? 'resource' : 'supplier',
        origin: 'local-research',
        details: {
          categoryNames: r.research.category_ids.map((id) => categories.get(id)!),
          research: {
            description: safe(r.research.description),
            products: list(r.research.products),
            specialties: list(r.research.specialties),
            destinations: list(r.research.destinations),
            markets: list(r.research.admitted_markets),
            directoryMarkets: list(r.research.archer_market_labels),
            website: safe(r.research.official_website),
            agentPortal: safe(r.research.agent_portal_url),
            registrationUrl: safe(r.research.registration_url),
            requirements: list(r.research.registration_requirements),
            eligibilityNotes: safe(r.research.eligibility_notes),
            benefits: list(r.research.agent_benefits),
            training: list(r.research.training),
            advantages: list(r.research.commercial_advantages),
            disadvantages: list(r.research.commercial_disadvantages),
            checkedAt: safe(r.research.verified_at),
            confidence: safe(r.research.confidence),
            sources: [
              ...new Set([
                ...r.research.source_ids,
                ...r.commissions.flatMap((cm) => cm.source_ids),
              ]),
            ].map((id) => {
              const s = sources.get(id);
              return {
                id,
                title: safe(s?.title),
                url: safe(s?.url),
                type: safe(s?.source_type),
                checkedAt: safe(s?.verified_at),
              };
            }),
          },
          brands: r.research.brand_ids.map((id) => brands.get(id)!),
          sourceIds: [...new Set(r.research.source_ids)],
          pendingFields: r.research.pending_fields,
          euEligibility: r.research.eu_eligible,
          priority: r.recommendation.priority,
          rates: r.commissions.map((cm) => ({
            id: cm.commission_id,
            brand: cm.brand_id ? (brands.get(cm.brand_id) ?? null) : null,
            product: safe(cm.product_name),
            gross: cm.gross_pct,
            min: cm.min_pct,
            max: cm.max_pct,
            status: safe(cm.status),
            sources: cm.source_ids,
            context: safe(cm.market_context),
            base: safe(cm.commission_base),
            paymentTerms: safe(cm.payment_terms),
            checkedAt: safe(cm.verified_at),
            splitApplies:
              typeof cm.archer_split_applies === 'boolean' ? cm.archer_split_applies : null,
          })),
          commissionRows: r.commissions.length,
          unknownCommissionRows: r.commissions.filter(
            (x) => x.gross_pct === null && x.min_pct === null && x.max_pct === null,
          ).length,
        },
      })),
    },
  };
}
export function filterSuppliers(rows: Supplier[], query: string, status: string, kind: string) {
  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  const q = normalize(query.trim());
  return rows.filter(
    (r) =>
      (!q ||
        normalize(
          [
            r.name,
            r.category,
            ...(r.details?.brands ?? []),
            ...(r.details?.research?.products ?? []),
            ...(r.details?.research?.destinations ?? []),
            ...(r.details?.research?.specialties ?? []),
          ].join(' '),
        ).includes(q)) &&
      (status === 'all' || r.registration === status) &&
      (kind === 'all' || r.kind === kind),
  );
}
export function addSupplier(
  state: Workspace,
  name: string,
  category: string,
  id: string,
): Workspace {
  name = name.trim();
  category = category.trim();
  if (!name || name.length > 200 || !category || category.length > 100 || !id)
    throw new Error('Enter a name and category.');
  const norm = (s: string) => s.normalize('NFKC').trim().toLowerCase();
  if (state.suppliers.some((s) => s.id === id || norm(s.name) === norm(name)))
    throw new Error('Supplier already exists.');
  return {
    ...state,
    suppliers: [
      ...state.suppliers,
      {
        id,
        name,
        category,
        registration: 'pending_verification',
        eligibility: null,
        score: null,
        kind: 'supplier',
        origin: 'example',
      },
    ],
  };
}
export function updateRegistration(state: Workspace, id: string, status: Registration): Workspace {
  if (
    !['registered', 'not_registered', 'pending_verification'].includes(status) ||
    !state.suppliers.some((s) => s.id === id)
  )
    throw new Error('Invalid supplier or registration.');
  return {
    ...state,
    suppliers: state.suppliers.map((s) => (s.id === id ? {...s, registration: status} : s)),
  };
}
const amount = (s: string, positive = false) => BigInt(parseEurCents(s, {positive}));
export function exampleQuote(price: string, base: string, gross: string, share: string) {
  const total = amount(price, true),
    commissionable = amount(base);
  if (commissionable > total) throw new Error('Commissionable base exceeds total price.');
  const agreement =
    gross.trim() === ''
      ? null
      : {
          grossBasisPoints: parsePercentBasisPoints(gross),
          atlasShareBasisPoints: parsePercentBasisPoints(share),
          verified: true as const,
          currency: 'EUR',
          reference: 'synthetic-demo-scenario',
        };
  const result = calculateCommission({cents: commissionable, currency: 'EUR'}, agreement);
  return {
    priceCents: total,
    grossCents: result.gross?.cents ?? null,
    netCents: result.net?.cents ?? null,
  };
}
export async function auditWorkflow(state: Workspace) {
  return runWorkflow({state, findings: [] as {title: string; count: number}[]}, [
    {
      id: 'check-registration',
      kind: 'deterministic',
      run: (s) => ({
        ...s,
        findings: [
          ...s.findings,
          {
            title: 'Registration needs review',
            count: s.state.suppliers.filter((r) => r.registration === 'pending_verification')
              .length,
          },
        ],
      }),
    },
    {
      id: 'check-market',
      kind: 'deterministic',
      run: (s) => ({
        ...s,
        findings: [
          ...s.findings,
          {
            title: 'Spain eligibility unknown',
            count: s.state.suppliers.filter((r) => r.eligibility === null).length,
          },
        ],
      }),
    },
    {
      id: 'separate-resources',
      kind: 'deterministic',
      run: (s) => ({
        ...s,
        findings: [
          ...s.findings,
          {
            title: 'Research resources (not operational suppliers)',
            count: s.state.suppliers.filter((r) => r.kind === 'resource').length,
          },
        ],
      }),
    },
  ]);
}

/** Category labels may themselves contain commas in authorized research. */
export function supplierCategories(s: Supplier): string[] {
  return s.details?.categoryNames ?? s.category.split(', ').filter(Boolean);
}
