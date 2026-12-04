import test from 'node:test';
import assert from 'node:assert/strict';
import {seedWorkspace} from '../src/demo-model.ts';
import {seedTravel} from '../src/travel.ts';
import {fillPlanningAssumptions} from '../src/planning-assumptions.ts';
import {commissionSummary} from '../src/supplier-commission.ts';
import {partnerSuppliers} from '../src/partners.ts';

test('assumptions fill only gaps, are marked, stay stable and create no partners', () => {
  const seed = seedWorkspace();
  const first = fillPlanningAssumptions(seed, '2026-01-01');
  assert.equal(first.rates, seed.suppliers.length);
  for (const s of first.workspace.suppliers) {
    const [rate] = s.details.rates;
    assert.ok(rate.gross >= 10 && rate.gross <= 16);
    assert.ok(s.score >= 60 && s.score <= 95);
    assert.equal(rate.status, 'estimated');
    assert.match(commissionSummary(s), /est\.$/);
  }
  const again = fillPlanningAssumptions(first.workspace, '2026-02-01');
  assert.deepEqual([again.rates, again.scores], [0, 0]);
  assert.equal(partnerSuppliers({...first.workspace, travel: {...seedTravel(), bookings: []}}, '2026-01-01').length, 0);
});
