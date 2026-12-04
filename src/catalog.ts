export type Registration = 'registered' | 'not_registered' | 'pending_verification';
export type CatalogRecord = {
  research_id: string;
  disposition: 'review_for_operational_supplier' | 'research_only';
  research: {
    supplier_id: string;
    official_name: string;
    category_ids: string[];
    brand_ids: string[];
    source_ids: string[];
    registration_status: Registration;
    spain_eligible: boolean | null;
    eu_eligible: boolean | null;
    pending_fields: string[];
    description?: string | null;
    products?: string[];
    specialties?: string[];
    destinations?: string[];
    admitted_markets?: string[];
    archer_market_labels?: string[];
    official_website?: string | null;
    agent_portal_url?: string | null;
    registration_url?: string | null;
    registration_requirements?: string[];
    eligibility_notes?: string | null;
    verified_at?: string | null;
    confidence?: string | null;
    agent_benefits?: string[];
    training?: string[];
    commercial_advantages?: string[];
    commercial_disadvantages?: string[];
  };
  registration: {supplier_id: string; status: Registration; source_id: string};
  recommendation: {
    supplier_id: string;
    score: number | null;
    priority: string | null;
    source_ids: string[];
  };
  commissions: {
    commission_id: string;
    supplier_id: string;
    brand_id: string | null;
    product_name?: string;
    market_context?: string | null;
    commission_base?: string | null;
    payment_terms?: string | null;
    verified_at?: string | null;
    archer_split_applies?: boolean | null;
    gross_pct: number | null;
    min_pct: number | null;
    max_pct: number | null;
    net_estimate_pct: number | null;
    conditional_net_at_80_pct: number | null;
    status: string;
    source_ids: string[];
  }[];
  brand_links: {supplier_id: string; brand_id: string}[];
};
export type Catalog = {
  format_version: string;
  coverage: {full_catalog_verified: boolean};
  counts: Record<string, number>;
  catalog: CatalogRecord[];
  categories: {category_id: string; name: string}[];
  brands: {brand_id: string; name: string}[];
  sources: {
    source_id: string;
    url?: string;
    title?: string;
    source_type?: string;
    verified_at?: string;
  }[];
};
function assert(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
function idSet<T>(rows: T[], key: keyof T): Set<string> {
  assert(Array.isArray(rows), 'Invalid collection: ' + String(key));
  const result = new Set<string>();
  for (const row of rows) {
    const id = row[key];
    assert(
      typeof id === 'string' && id.trim() && !result.has(id),
      'Invalid/duplicate ' + String(key) + ': ' + String(id),
    );
    result.add(id);
  }
  return result;
}
function refs(ids: string[], allowed: Set<string>, label: string) {
  assert(Array.isArray(ids), 'Missing references: ' + label);
  for (const id of ids) assert(allowed.has(id), 'Unknown ' + label + ': ' + id);
}
function pct(value: unknown) {
  return (
    value === null ||
    (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100)
  );
}
export function validateCatalog(input: unknown): Catalog {
  assert(typeof input === 'object' && input !== null, 'Invalid catalog');
  const c = input as Catalog;
  assert(c.format_version === '1.0.0', 'Unsupported catalog version');
  assert(typeof c.coverage?.full_catalog_verified === 'boolean', 'Missing coverage');
  idSet(c.catalog, 'research_id');
  const categories = idSet(c.categories, 'category_id'),
    brands = idSet(c.brands, 'brand_id'),
    sources = idSet(c.sources, 'source_id');
  const commissions = new Set<string>();
  for (const row of c.catalog) {
    const r = row.research;
    assert(
      r?.supplier_id === row.research_id &&
        typeof r.official_name === 'string' &&
        r.official_name.trim(),
      'Supplier identity mismatch',
    );
    assert(
      ['review_for_operational_supplier', 'research_only'].includes(row.disposition),
      'Invalid disposition',
    );
    assert(
      ['registered', 'not_registered', 'pending_verification'].includes(r.registration_status),
      'Invalid registration',
    );
    assert(
      row.registration?.supplier_id === row.research_id &&
        row.registration.status === r.registration_status,
      'Registration mismatch',
    );
    assert(
      [null, true, false].includes(r.spain_eligible) && [null, true, false].includes(r.eu_eligible),
      'Unknown eligibility must be null',
    );
    assert(Array.isArray(r.pending_fields), 'Missing pending fields');
    refs(r.category_ids, categories, 'category');
    refs(r.brand_ids, brands, 'brand');
    refs(r.source_ids, sources, 'source');
    refs([row.registration.source_id], sources, 'registration source');
    assert(
      row.recommendation?.supplier_id === row.research_id && pct(row.recommendation.score),
      'Invalid recommendation',
    );
    refs(row.recommendation.source_ids, sources, 'recommendation source');
    assert(
      Array.isArray(row.commissions) && Array.isArray(row.brand_links),
      'Missing supplier relations',
    );
    for (const cm of row.commissions) {
      assert(
        typeof cm.commission_id === 'string' &&
          cm.commission_id &&
          !commissions.has(cm.commission_id) &&
          cm.supplier_id === row.research_id,
        'Invalid commission identity',
      );
      commissions.add(cm.commission_id);
      // 'local-' is reserved for manually entered agreements; imported research may never claim it.
      assert(!cm.commission_id.startsWith('local-'), 'Reserved commission ID: ' + cm.commission_id);
      if (cm.brand_id !== null) refs([cm.brand_id], brands, 'commission brand');
      for (const value of [
        cm.gross_pct,
        cm.min_pct,
        cm.max_pct,
        cm.net_estimate_pct,
        cm.conditional_net_at_80_pct,
      ])
        assert(pct(value), 'Invalid commission percentage');
      assert(
        cm.min_pct === null || cm.max_pct === null || cm.min_pct <= cm.max_pct,
        'Invalid commission range',
      );
      refs(cm.source_ids, sources, 'commission source');
    }
    for (const link of row.brand_links) {
      assert(link.supplier_id === row.research_id, 'Brand relation mismatch');
      refs([link.brand_id], brands, 'brand relation');
    }
  }
  const counts = auditCatalog(c);
  assert(
    c.counts?.catalog === counts.total &&
      c.counts.ordinary === counts.operationalCandidates &&
      c.counts.research_only === counts.researchOnly &&
      c.counts.registered === counts.registered,
    'Manifest count mismatch',
  );
  return c;
}
export function auditCatalog(c: Catalog) {
  return {
    total: c.catalog.length,
    operationalCandidates: c.catalog.filter(
      (r) => r.disposition === 'review_for_operational_supplier',
    ).length,
    researchOnly: c.catalog.filter((r) => r.disposition === 'research_only').length,
    registered: c.catalog.filter((r) => r.registration.status === 'registered').length,
    notRegistered: c.catalog.filter((r) => r.registration.status === 'not_registered').length,
    pendingRegistration: c.catalog.filter((r) => r.registration.status === 'pending_verification')
      .length,
    unknownSpainEligibility: c.catalog.filter((r) => r.research.spain_eligible === null).length,
    commissionRows: c.catalog.reduce((n, r) => n + r.commissions.length, 0),
    unknownCommissionRows: c.catalog.reduce(
      (n, r) => n + r.commissions.filter((cm) => cm.status === 'unknown').length,
      0,
    ),
    ranked: c.catalog.filter((r) => r.recommendation.score !== null).length,
    completeCoverage: c.coverage.full_catalog_verified,
  };
}
// Deliberate allowlist: no contracts, contacts, rates, source URLs, private registration states or notes.
// A reviewer still must authorize each ID for public redistribution before build/deployment.
export function publicCatalogPreview(c: Catalog, approvedIds: ReadonlySet<string>) {
  return c.catalog
    .filter((r) => approvedIds.has(r.research_id))
    .map((r) => ({
      id: r.research_id,
      name: r.research.official_name,
      categories: r.research.category_ids.map(
        (id) => c.categories.find((k) => k.category_id === id)!.name,
      ),
      brands: r.research.brand_ids.map((id) => c.brands.find((k) => k.brand_id === id)!.name),
      disposition: r.disposition,
    }));
}
