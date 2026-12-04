// DEMO-02 · the twelve stories: built through domain commands, deterministic, fictional, relative to the reference date.
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateScenario, scenarioStories} from '../src/scenarios.ts';
import {stableId, storyKeys, fictionalSuppliers} from '../src/scenario-stories.ts';
import {isArchived} from '../src/sales.ts';
import {commissionRows} from '../src/commission-ledger.ts';
import {renewalQueue} from '../src/rate-rules.ts';
import {addDays} from '../src/dates.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const full = (referenceDate, seed = 1) =>
  generateScenario('full', {referenceDate, seed, now: new Date('2026-12-04T00:00:00Z')}).snapshot;
const records = (s) => [
  ...s.travel.customers,
  ...s.travel.trips,
  ...s.travel.bookings,
  ...s.travel.items,
  ...s.leads,
  ...s.proposals,
  ...s.acceptances,
  ...s.services,
  ...s.travelers,
  ...s.tasks,
  ...s.communications,
  ...s.guideEntries,
  ...s.companions,
  ...s.campaignDrafts,
];

test('stable ids are UUIDs, depend on the name and are unique across every record', () => {
  assert.match(stableId('x'), UUID);
  assert.equal(stableId('x'), stableId('x'));
  assert.notEqual(stableId('x'), stableId('y'));
  const ids = records(full('2026-12-04')).map((r) => r.id);
  assert.ok(ids.length > 80);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, UUID);
});

test('full covers every pipeline stage and the agreed stories', () => {
  const s = full('2026-12-04');
  const active = s.leads.filter((l) => !isArchived(l));
  for (const stage of ['new', 'qualified', 'proposal', 'won', 'lost'])
    assert.ok(active.some((l) => l.stage === stage), stage);
  assert.equal(s.leads.filter(isArchived).length, 1);
  // Volume (DEMO-02): counts of the stored records.
  assert.equal(s.travel.customers.length, 35);
  assert.equal(s.leads.length, 45);
  assert.equal(s.travel.bookings.length, 12);
  assert.equal(s.campaignDrafts.length, 4);
  assert.equal(s.companions.length, 65);
  assert.ok(s.proposals.some((p) => p.offerGroupId), 'offers with alternatives');
  assert.ok(s.acceptances.length >= 6, 'bookings come from recorded acceptances');
  assert.ok(s.clientPackets.length === 1 && s.guideEntries.length === 3);
  // Commission in every state: settled (reconciled), partly received and overdue, confirmed, and unconfirmed.
  const rows = commissionRows(s.travel, s.commercialLinks, s.commissionLedger);
  for (const status of ['reconciled', 'partial', 'confirmed', 'unconfirmed'])
    assert.ok(rows.some((r) => r.status === status), status);
  assert.ok(rows.every((r) => r.estimate !== null), 'every booking has an estimate from its agreement');
  assert.ok(s.services.some((x) => x.details?.kind === 'cruise'));
  assert.ok(s.services.some((x) => x.status === 'reserved' && x.bookingId));
});

test('presets load only their stories, and every story is in Full', () => {
  for (const [key, keys] of Object.entries(scenarioStories)) {
    const {snapshot, counts} = generateScenario(key, {referenceDate: '2026-12-04'});
    if (key === 'full') continue;
    assert.equal(counts.customers, keys.length, key);
    // One inquiry per story, plus the earlier settled trip of the commission customer.
    assert.equal(snapshot.leads.length, keys.length + (keys.includes('commission') ? 1 : 0), key);
  }
  assert.deepEqual([...scenarioStories.full].sort(), [...storyKeys].sort());
});

test('data reads as a real agency but stays fictional: example.invalid emails, invented suppliers', () => {
  const s = full('2026-12-04');
  for (const c of s.travel.customers) assert.match(c.profile.email, /@example\.invalid$/);
  const examples = s.suppliers.filter((x) => x.origin === 'example');
  assert.equal(examples.length, fictionalSuppliers.length);
  const catalog = new Set(
    s.suppliers.filter((x) => x.origin !== 'example').map((x) => x.name.toLowerCase()),
  );
  for (const x of examples) assert.ok(!catalog.has(x.name.toLowerCase()), x.name);
  for (const b of s.travel.bookings)
    assert.ok(
      examples.some((x) => x.id === b.supplierId && x.name === b.supplierName),
      b.title,
    );
  assert.doesNotMatch(JSON.stringify(s), /@(?!example\.invalid)[a-z0-9-]+\.[a-z]{2,}/i);
  // No placeholder wording in anything a person reads.
  const visible = JSON.stringify([
    s.travel,
    s.leads,
    s.proposals,
    s.services,
    s.tasks,
    s.communications,
    s.guideEntries,
    s.commissionLedger,
    s.tripDocuments.map(({file, ...d}) => d),
    examples,
  ])
    .replace(/@example\.invalid/g, '')
    .replace(/"origin":"example"/g, ''); // internal enum, never displayed
  assert.doesNotMatch(visible, /\b(demo|fictional|synthetic|illustrative|example)\b/i);
});

test('partners have the agency agreement; the public catalog only marked estimates, and one renewal is due', () => {
  const s = full('2026-12-04');
  for (const x of s.suppliers.filter((x) => x.origin !== 'example'))
    assert.ok(
      (x.details?.rates ?? []).every(
        (r) => r.id.startsWith('local-assumed-') && r.status === 'estimated',
      ),
      x.name,
    );
  const partners = s.suppliers.filter((x) => x.origin === 'example');
  assert.ok(partners.every((x) => x.details?.rates?.length === 1));
  assert.deepEqual(
    renewalQueue(s, '2026-12-04').map((r) => [r.supplier, r.status]),
    [['Caminara Tours', 'renewal due']],
  );
});

test('money is whole cents and never more paid than owed', () => {
  const s = full('2026-12-04');
  for (const b of s.travel.bookings) {
    assert.ok(Number.isInteger(b.total) && Number.isInteger(b.paid) && b.paid <= b.total);
    assert.equal(b.paid, (b.payments ?? []).reduce((n, p) => n + p.amount, 0));
  }
  for (const p of s.proposals) assert.ok(Number.isInteger(p.amount ?? p.amountCents ?? 0));
});

test('dates move with the reference date, across a month and year change, with the same records', () => {
  const a = full('2026-12-04'),
    b = full('2027-02-26');
  const shift = (d) => addDays(d, 84);
  assert.deepEqual(
    a.travel.trips.map((t) => [t.id, shift(t.start), shift(t.end)]),
    b.travel.trips.map((t) => [t.id, t.start, t.end]),
  );
  assert.deepEqual(
    a.travel.bookings.map((x) => shift(x.schedule.balanceDue)),
    b.travel.bookings.map((x) => x.schedule.balanceDue),
  );
  // Story checks that only hold if dates follow the reference date.
  for (const [s, r] of [
    [a, '2026-12-04'],
    [b, '2027-02-26'],
  ]) {
    const trip = (dest) => s.travel.trips.find((t) => t.destination === dest);
    const booking = (dest) => s.travel.bookings.find((x) => x.tripId === trip(dest).id);
    assert.equal(trip('Disneyland Paris').start, addDays(r, 10));
    assert.equal(booking('Disneyland Paris').paid, booking('Disneyland Paris').total);
    const overdue = booking('Greek islands cruise');
    assert.ok(overdue.schedule.balanceDue < r && overdue.paid < overdue.total, 'overdue balance');
    assert.ok(trip('Lisbon and Porto').end < r, 'commission story has travelled');
  }
});

test('another seed gives other ids but the same stories', () => {
  const a = full('2026-12-04', 1),
    b = full('2026-12-04', 2);
  assert.notEqual(a.travel.trips[0].id, b.travel.trips[0].id);
  assert.deepEqual(
    a.travel.trips.map((t) => t.destination),
    b.travel.trips.map((t) => t.destination),
  );
});

test('timelines are coherent: no service change or payment before its booking was accepted', () => {
  for (const r of ['2026-12-04', '2027-02-26']) {
    const s = full(r);
    for (const b of s.travel.bookings) {
      const accepted = s.acceptances.find((a) => a.bookingId === b.id).recordedAt;
      for (const p of b.payments ?? []) assert.ok(p.recordedAt >= accepted, b.title);
      for (const sv of s.services.filter((x) => x.bookingId === b.id))
        for (const h of sv.history ?? [])
          assert.ok(h.at >= accepted && h.at < r + 'T23:59', sv.title);
    }
  }
});
