import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {readResearchZip} from '../src/research-pack.ts';
import {importResearch} from '../src/demo-model.ts';
import {commissionSummary} from '../src/supplier-commission.ts';

// Minimal deflated zip: local headers, central directory and end record (no CRC check by the reader).
function zip(files) {
  const local = [], central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), data = deflateRawSync(Buffer.from(text));
    const l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20);
    c.writeUInt16LE(n.length, 28); c.writeUInt32LE(offset, 42);
    local.push(l, n, data); central.push(c, n);
    offset += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(offset, 16);
  const all = Buffer.concat([...local, dir, end]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}
const supplier = (id, record_type) => ({supplier_id: id, official_name: id, record_type, category_ids: ['hotels'], brand_ids: [], source_ids: ['src'], registration_status: 'registered', spain_eligible: null, eu_eligible: null, pending_fields: []});
const data = {
  suppliers: [supplier('synthetic-hotels', 'supplier'), supplier('synthetic-portal', 'portal_or_resource')],
  commissions: [{commission_id: 'synthetic-rate', supplier_id: 'synthetic-hotels', brand_id: null, product_name: 'Rooms', gross_pct: null, min_pct: 3, max_pct: 10, net_estimate_pct: null, conditional_net_at_80_pct: null, status: 'variable', source_ids: ['src']}],
  recommendations: ['synthetic-hotels', 'synthetic-portal'].map((id) => ({supplier_id: id, score: null, priority: null, source_ids: []})),
  'registration-status': ['synthetic-hotels', 'synthetic-portal'].map((id) => ({supplier_id: id, status: 'registered', source_id: 'src'})),
  sources: [{source_id: 'src', title: 'Synthetic'}],
  brands: [],
  categories: [{category_id: 'hotels', name: 'Hotels'}],
  'supplier-brands': [],
};
const files = (d = data) => Object.fromEntries(Object.entries(d).map(([k, v]) => [`pack/data/${k}.json`, JSON.stringify(v)]));

test('a research pack imports with ranges kept as ranges and portals kept as resources', async () => {
  const {workspace} = importResearch(await readResearchZip(zip(files())), '2026-01-01T00:00:00Z');
  const [hotels, portal] = workspace.suppliers;
  assert.equal(hotels.kind, 'supplier');
  assert.equal(portal.kind, 'resource');
  assert.equal(hotels.registration, 'registered');
  assert.equal(commissionSummary(hotels), '3–10%');
});
test('an incomplete, oversized or unreadable pack is rejected', async () => {
  const {brands, ...rest} = data;
  await assert.rejects(readResearchZip(zip(files(rest))), /missing: brands/);
  await assert.rejects(readResearchZip(zip({...files(), 'pack/data/brands.json': ' '.repeat(6 * 1024 * 1024) + '[]'})), /too large/);
  await assert.rejects(readResearchZip(new ArrayBuffer(64)), /not a readable/);
});
