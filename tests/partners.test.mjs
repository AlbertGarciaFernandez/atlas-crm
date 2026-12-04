// MOD-02 · Partner suppliers list only agreements and bookings the agency recorded.
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateScenario} from '../src/scenarios.ts';
import {partnerSuppliers} from '../src/partners.ts';

const s = generateScenario('full', {referenceDate: '2026-12-04', now: new Date('2026-12-04T00:00:00Z')})
  .snapshot;

test('partners are the invented suppliers with agreements; the public directory stays out', () => {
  const rows = partnerSuppliers(s, '2026-12-04');
  const ids = new Set(s.suppliers.filter((x) => x.origin === 'example').map((x) => x.id));
  assert.equal(rows.length, ids.size);
  assert.ok(rows.every((r) => ids.has(r.id)));
});

test('agreement state, net percentage and booking totals', () => {
  const rows = partnerSuppliers(s, '2026-12-04');
  const by = (name) => rows.find((r) => r.name === name);
  assert.deepEqual(
    rows.map((r) => [r.name, r.agreements[0].state]),
    [
      ['Velaro Parks Wholesale', 'current'],
      ['Nautilia Cruise Partners', 'current'],
      ['Altamar Hotels Collection', 'current'],
      ['Caminara Tours', 'renewal due'],
      ['Bahia Azul Cruises', 'current'],
      ['Brisa Transfers', 'unsigned'],
    ],
  );
  assert.equal(by('Velaro Parks Wholesale').agreements[0].netPct, 8);
  assert.equal(by('Brisa Transfers').agreements[0].netPct, null);
  const value = s.travel.bookings
    .filter((b) => b.supplierId === by('Caminara Tours').id)
    .reduce((n, b) => n + b.total, 0);
  assert.equal(by('Caminara Tours').bookingValueCents, value);
  assert.equal(by('Caminara Tours').toCollectCents, 11000);
});
