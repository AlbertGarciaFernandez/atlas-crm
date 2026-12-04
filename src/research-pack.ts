// Reads the research pack (.zip with split data/*.json files) in the browser and assembles the catalog that
// importResearch validates. The archive is untrusted input: only the eight expected files are read, each
// with a size limit, and nothing in it is executed or fetched.
const parts = [
  'suppliers',
  'commissions',
  'recommendations',
  'registration-status',
  'sources',
  'brands',
  'categories',
  'supplier-brands',
] as const;
type Part = (typeof parts)[number];
import {englishPack} from './research-english.ts';

type Row = Record<string, unknown>;
export type PackFiles = Record<Part, Row[]>;

export const PACK_FILE_LIMIT = 5 * 1024 * 1024;

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const reader = new Blob([data])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))
    .getReader();
  const decoder = new TextDecoder();
  let text = '',
    size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    // The declared size is not trusted: stop as soon as the real output passes the limit.
    if (size > PACK_FILE_LIMIT) throw Error('A file in the research pack is too large.');
    text += decoder.decode(value, {stream: true});
  }
}

export async function readResearchZip(buffer: ArrayBuffer): Promise<unknown> {
  const view = new DataView(buffer),
    bytes = new Uint8Array(buffer),
    bad = () => Error('This is not a readable research pack.');
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw bad();
  const found: Partial<PackFiles> = {};
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw bad();
    const method = view.getUint16(at + 10, true),
      size = view.getUint32(at + 20, true),
      nameLength = view.getUint16(at + 28, true),
      local = view.getUint32(at + 42, true),
      name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    const part = parts.find((p) => name === `data/${p}.json` || name.endsWith(`/data/${p}.json`));
    if (!part || name.startsWith('__MACOSX')) continue;
    if (found[part] || (method !== 0 && method !== 8) || size > PACK_FILE_LIMIT) throw bad();
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.slice(start, start + size);
    const rows = JSON.parse(method === 8 ? await inflate(data) : new TextDecoder().decode(data));
    if (!Array.isArray(rows)) throw bad();
    found[part] = rows;
  }
  const missing = parts.filter((p) => !found[p]);
  if (missing.length) throw Error('Research pack is missing: ' + missing.join(', ') + '.');
  return catalogFromPack(englishPack(found as PackFiles));
}

export function catalogFromPack(f: PackFiles) {
  const by = (rows: Row[]) => {
    const map = new Map<unknown, Row[]>();
    for (const r of rows) map.set(r.supplier_id, [...(map.get(r.supplier_id) ?? []), r]);
    return map;
  };
  const commissions = by(f.commissions),
    registrations = by(f['registration-status']),
    recommendations = by(f.recommendations),
    links = by(f['supplier-brands']);
  const catalog = f.suppliers.map((s) => ({
    research_id: s.supplier_id,
    // Portals and joint listings are reference material, not a supplier the agency books with.
    disposition: s.record_type === 'supplier' ? 'review_for_operational_supplier' : 'research_only',
    research: s,
    registration: registrations.get(s.supplier_id)?.[0],
    recommendation: recommendations.get(s.supplier_id)?.[0],
    commissions: commissions.get(s.supplier_id) ?? [],
    brand_links: links.get(s.supplier_id) ?? [],
  }));
  const count = (disposition: string) =>
    catalog.filter((r) => r.disposition === disposition).length;
  return {
    format_version: '1.0.0',
    coverage: {full_catalog_verified: false},
    counts: {
      catalog: catalog.length,
      ordinary: count('review_for_operational_supplier'),
      research_only: count('research_only'),
      registered: catalog.filter((r) => r.registration?.status === 'registered').length,
    },
    categories: f.categories,
    brands: f.brands,
    sources: f.sources,
    catalog,
  };
}
