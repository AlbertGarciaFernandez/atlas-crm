import test from 'node:test';
import assert from 'node:assert/strict';
import {generateScenario} from '../src/scenarios.ts';
import {findSuppliersFor} from '../src/supplier-finder.ts';
import {englishPack} from '../src/research-english.ts';

const {suppliers} = generateScenario('full', {referenceDate: '2026-12-04'}).snapshot;

test('a plain request finds the supplier that sells it, in either language', () => {
  for (const q of ['family cruise to Norway', 'crucero'])
    assert.equal(findSuppliersFor(suppliers, q)[0].supplier.name, 'Nautilia Cruise Partners');
  assert.equal(findSuppliersFor(suppliers, 'airport transfers')[0].supplier.name, 'Brisa Transfers');
  assert.deepEqual(findSuppliersFor(suppliers, '  to '), []);
});

test('standard research wording is translated and other text is kept', () => {
  const out = englishPack({
    categories: [{category_id: 'cruceros', name: 'Cruceros marítimos'}],
    commissions: [{product_name: 'Hoteles', market_context: 'Nota libre.'}],
    suppliers: [{category_ids: ['cruceros'], description: 'Oferta identificada en el directorio: x.'}],
  });
  assert.equal(out.categories[0].name, 'Ocean cruises');
  assert.deepEqual(out.commissions[0], {product_name: 'Hotels', market_context: 'Nota libre.'});
  assert.equal(out.suppliers[0].description, 'Directory listing: Ocean cruises.');
});
