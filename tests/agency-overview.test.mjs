// MOD-01 · Each Overview figure adds up from the records it opens.
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateScenario} from '../src/scenarios.ts';
import {agencyOverview} from '../src/agency-overview.ts';

const today = '2026-12-04';
const s = generateScenario('full', {referenceDate: today, now: new Date('2026-12-04T00:00:00Z')}).snapshot;
const kpi = (o, key) => o.kpis.find((k) => k.key === key);

test('figures match their records', () => {
  const o = agencyOverview(s, today);
  const balance = s.travel.bookings.reduce((n, b) => n + b.total - b.paid, 0);
  assert.equal(kpi(o, 'balances').value, balance);
  assert.equal(kpi(o, 'balances').late, 310000);
  assert.equal(kpi(o, 'commission').value, 124600);
  assert.equal(kpi(o, 'commission').late, 11000);
  assert.equal(kpi(o, 'inquiries').value, s.leads.filter((l) => l.stage === 'new' && !l.archive).length);
  assert.equal(kpi(o, 'tasks').value, s.tasks.filter((t) => !t.done).length);
  assert.ok(o.departures.every((d) => d.end >= today));
  assert.ok(o.activity.every((a, i) => !i || Date.parse(o.activity[i - 1].at) >= Date.parse(a.at)));
});

test('a snoozed alert stays out until its date', () => {
  const first = agencyOverview(s, today).attention[0];
  const receipts = [{id: first.id, read: true, snoozeUntil: '2026-12-10'}];
  const has = (day) =>
    agencyOverview({...s, alertReceipts: receipts}, day).attention.some((a) => a.id === first.id);
  assert.equal(has(today), false);
  assert.equal(has('2026-12-10'), true);
});

test('an empty workspace gives zeros and no entries', () => {
  const e = generateScenario('empty', {referenceDate: today}).snapshot;
  const o = agencyOverview(e, today);
  assert.ok(o.kpis.every((k) => k.value === 0 && k.late === 0));
  assert.deepEqual([o.attention, o.departures, o.activity], [[], [], []]);
});

test('the short calendar covers 14 days and only open items', () => {
  const o = agencyOverview(s, today);
  assert.ok(o.calendar.length);
  assert.ok(o.calendar.every((d) => d.date >= today && d.date <= '2026-12-17' && d.entries.length));
  assert.ok(o.calendar.flatMap((d) => d.entries).every((e) => !['paid', 'completed'].includes(e.status)));
});
