import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteState, quoteVersions, compareQuotes} from '../src/proposal-compare.ts';
import {suggestActions} from '../src/copilot-suggestions.ts';
import {generateScenario} from '../src/scenarios.ts';

const line = (description, unitCents) => ({id: description, description, quantity: 2, unitCents});
const q = (id, extra = {}) => ({id, tripId: 't', title: id, amountCents: 200, status: 'draft', ...extra});

test('state, versions and line comparison come from the stored records', () => {
  const rows = [q('a', {supersededBy: 'b'}), q('b', {supersedes: 'a', validUntil: '2027-01-01'})];
  assert.deepEqual(quoteVersions(rows, 'b').map((p) => p.id), ['a', 'b']);
  assert.equal(quoteState(rows, [], rows[0], '2026-12-04'), 'superseded');
  assert.equal(quoteState(rows, [], rows[1], '2027-02-01'), 'expired');
  assert.equal(quoteState(rows, [{proposalId: 'b'}], rows[1], '2027-02-01'), 'booked');
  const c = compareQuotes(
    q('x', {amountCents: 200, lines: [line('Hotel', 100)]}),
    q('y', {amountCents: 500, lines: [line('Hotel', 150), line('Flights', 100)]}),
  );
  assert.equal(c.difference, 300);
  assert.deepEqual(c.lines, [
    {description: 'Hotel', a: 200, b: 300},
    {description: 'Flights', a: null, b: 200},
  ]);
});

test('suggestions point at real trips that are not over, with unique ids', () => {
  const s = generateScenario('full', {referenceDate: '2026-12-04'}).snapshot;
  const out = suggestActions(s, '2026-12-04');
  assert.ok(out.some((x) => x.action === 'Prepare a quote'));
  assert.ok(out.some((x) => x.action === 'Prepare the travel pack'));
  assert.equal(new Set(out.map((x) => x.id)).size, out.length);
  for (const x of out) assert.ok(s.travel.trips.some((t) => t.id === x.tripId && t.end >= '2026-12-04'));
});
