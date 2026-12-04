// MOD-05 · Ledger summary: stages, totals that never double count, per supplier and by expected month.
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateScenario} from '../src/scenarios.ts';
import {commissionRows, commissionStage, commissionSummary} from '../src/commission-ledger.ts';

const today = '2026-12-04';
const s = generateScenario('full', {referenceDate: today, seed: 1, now: new Date('2026-12-04T00:00:00Z')})
  .snapshot;
const rows = commissionRows(s.travel, s.commercialLinks, s.commissionLedger);
const totals = new Map(s.travel.bookings.map((b) => [b.id, b.total]));
const sum = commissionSummary(rows, totals, today);

test('every stage is present and overdue means confirmed, not fully received and past the expected date', () => {
  const stages = rows.map((r) => commissionStage(r, today));
  for (const st of ['to-confirm', 'to-collect', 'overdue', 'settled']) assert.ok(stages.includes(st), st);
  for (const r of rows.filter((r) => commissionStage(r, today) === 'overdue'))
    assert.ok(r.expectedAt < today && r.outstanding > 0);
});

test('totals add up from the rows and estimates exclude confirmed bookings', () => {
  const t = sum.totals;
  assert.equal(t.toCollect, t.confirmed - t.received);
  assert.equal(
    t.estimatedUnconfirmed,
    rows.filter((r) => r.status === 'unconfirmed').reduce((n, r) => n + r.estimate, 0),
  );
  assert.equal(sum.suppliers.reduce((n, x) => n + x.toCollect, 0), t.toCollect);
  assert.equal(sum.suppliers.reduce((n, x) => n + x.bookings, 0), rows.length);
  assert.equal(sum.expected.reduce((n, m) => n + m.cents, 0), t.toCollect);
  assert.equal(sum.expected[0].month, 'Overdue');
  assert.equal(sum.expected[0].cents, t.overdue);
});
