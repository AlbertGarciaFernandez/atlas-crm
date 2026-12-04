// MOD-03 · travel file activity: recorded timestamps only, newest first, linked to the panel that holds them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {tripActivity} from '../src/trip-activity.ts';
import {generateScenario} from '../src/scenarios.ts';

const R = '2026-12-04';
const s = generateScenario('full', {referenceDate: R}).snapshot;
const tripOf = (d) => s.travel.trips.find((t) => t.destination === d).id;
const titles = (d) => tripActivity(s, tripOf(d)).map((e) => e.title);

test('entries come only from stored timestamps, newest first, for this trip only', () => {
  for (const t of s.travel.trips) {
    const rows = tripActivity(s, t.id);
    for (let i = 1; i < rows.length; i++)
      assert.ok(Date.parse(rows[i - 1].at) >= Date.parse(rows[i].at), t.destination);
    for (const r of rows) assert.ok(Number.isFinite(Date.parse(r.at)));
  }
  // Quotes have no timestamp and due dates are not events.
  const all = s.travel.trips.flatMap((t) => tripActivity(s, t.id));
  assert.ok(!all.some((e) => /quote|due/i.test(e.title)));
});

test('each story shows the records it really has', () => {
  const orlando = titles('Orlando Family Adventure');
  for (const t of ['Inquiry received', 'Acceptance recorded', 'Payment recorded', 'Service confirmed'])
    assert.ok(orlando.includes(t), t);
  assert.equal(orlando.filter((t) => t === 'Payment recorded').length, 1);
  assert.ok(titles('Seville and Granada').includes('Document attached'));
  assert.ok(titles('Japan Grand Tour').includes('Client pack published'));
  const lisbon = titles('Lisbon and Porto');
  assert.ok(lisbon.includes('Commission confirmed') && lisbon.includes('Commission received'));
  assert.equal(lisbon.filter((t) => t === 'Payment recorded').length, 2);
  assert.ok(titles('Greek islands cruise').includes('Message recorded (phone)'));
  // The Mexico trip only has its inquiry: an open task is not an event.
  assert.deepEqual(titles('Mexico & Caribbean'), ['Inquiry received']);
  const paymentRow = tripActivity(s, tripOf('Orlando Family Adventure')).find(
    (e) => e.title === 'Payment recorded',
  );
  assert.equal(paymentRow.panel, 'reservations');
  assert.match(paymentRow.detail, /RCPT-ORL-1/);
});

test('a record without a valid timestamp is left out rather than guessed', () => {
  const travel = {
    customers: [],
    trips: [{id: 't', customerId: 'c', destination: 'X', start: '2027-01-01', end: '2027-01-02'}],
    bookings: [
      {id: 'b', tripId: 't', title: 'B', total: 100, paid: 100, payments: [{amount: 100, recordedAt: ''}]},
    ],
    items: [],
  };
  const tasks = [
    {id: 'k', customerId: 'c', tripId: 't', title: 'Done, no time', due: '2027-01-01', priority: 'normal', done: true, completedAt: null},
    {id: 'k2', customerId: 'c', tripId: 't', title: 'Done', due: '2027-01-01', priority: 'normal', done: true, completedAt: '2026-12-01T10:00:00Z'},
  ];
  assert.deepEqual(
    tripActivity({travel, tasks}, 't').map((e) => e.detail),
    ['Done'],
  );
});
