// MOD-02 · Filters only match what is recorded on the supplier.
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateScenario} from '../src/scenarios.ts';
import {matchesTerms, noTermsFilter} from '../src/supplier-filters.ts';

const {suppliers} = generateScenario('full', {referenceDate: '2026-12-04'}).snapshot;
const names = (f) => suppliers.filter((s) => matchesTerms(s, {...noTermsFilter, ...f})).map((s) => s.name);

test('product, market and commission filters', () => {
  assert.equal(names({}).length, suppliers.length);
  assert.deepEqual(names({product: 'cruise'}), ['Nautilia Cruise Partners', 'Bahia Azul Cruises']);
  assert.equal(names({commission: 'recorded'}).length, suppliers.filter((s) => s.kind === 'supplier').length);
  assert.equal(names({commission: 'none'}).length, suppliers.filter((s) => s.kind !== 'supplier').length);
  assert.equal(names({market: 'es'}).length, 6);
  assert.deepEqual(names({brand: 'zzz'}), []);
});
