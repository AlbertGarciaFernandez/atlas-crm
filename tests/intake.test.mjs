// TASS-01/02 · product blocks, child ages, contact matching and idempotent customer requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createLead, updateInquiry, describeChildren, describeProductDetails} from '../src/sales.ts';
import {submitIntake, contactMatches, normalizePhone, INTAKE_SOURCE} from '../src/intake.ts';
import {saveCustomer} from '../src/customers.ts';
import {seedShowcaseTravel} from '../src/travel.ts';

const t0 = seedShowcaseTravel(),
  ctx = {travel: t0, proposals: []};
const brief = {
  type: 'theme-parks',
  start: '2027-07-01',
  end: '2027-07-10',
  adults: 2,
  children: 2,
  childAges: [4, 9],
  departure: 'Madrid',
  preferences: '',
  products: ['disney', 'cruise'],
  productDetails: {
    disney: {parks: ' Magic Kingdom ', parkDays: '4'},
    cruise: {line: '', cabin: 'Balcony', port: 'Port Canaveral'},
  },
};
const profile = (over) => ({
  firstName: 'Ana',
  lastName: 'Ruiz',
  email: '',
  phone: '',
  country: 'ES',
  language: 'es',
  newsletterConsent: false,
  status: 'active',
  notes: '',
  preferences: '',
  origin: '',
  tags: [],
  ...over,
});
const req = (over = {}) => ({
  submissionId: '11111111-1111-4111-8111-111111111111',
  newCustomerId: '22222222-2222-4222-8222-222222222222',
  contact: {
    firstName: 'Lucía',
    lastName: 'Vega',
    email: 'Vega@Example.invalid',
    phone: '+34 600 000 999',
    language: 'es',
  },
  consent: true,
  newsletter: false,
  destination: 'Orlando parks and cruise',
  budget: '8000',
  brief,
  ...over,
});

test('TASS-01 product blocks keep only selected products, trimmed, and empty fields drop', () => {
  const [l] = createLead([], ctx, {
    id: 'l',
    customerId: 'c1',
    destination: 'Orlando',
    budget: '5000',
    brief,
  });
  assert.deepEqual(l.brief.productDetails, {
    disney: {parks: 'Magic Kingdom', parkDays: '4'},
    cruise: {cabin: 'Balcony', port: 'Port Canaveral'},
  });
  assert.deepEqual(l.brief.childAges, [4, 9]);
  assert.deepEqual(describeProductDetails(l.brief.productDetails), [
    'disney: Magic Kingdom · 4 disney park days',
    'cruise: Balcony · Port Canaveral',
  ]);
  assert.equal(describeChildren(l.brief), '2 child(ren) aged 4, 9');
  // Unselecting a product removes its block on the next save.
  const [edited] = updateInquiry([l], ctx, 'l', {
    customerId: 'c1',
    destination: 'Orlando',
    budget: '5000',
    brief: {...l.brief, products: ['disney']},
  });
  assert.deepEqual(Object.keys(edited.brief.productDetails), ['disney']);
});
test('TASS-01 ages must match the number of children and stay within 0–17; old briefs without ages are valid', () => {
  for (const childAges of [[4], [4, 18], [4, 2.5], [-1, 3]])
    assert.throws(
      () =>
        createLead([], ctx, {
          id: 'x',
          customerId: 'c1',
          destination: 'D',
          budget: '10',
          brief: {...brief, childAges},
        }),
      /one age between 0 and 17/,
    );
  const [legacy] = createLead([], ctx, {
    id: 'y',
    customerId: 'c1',
    destination: 'D',
    budget: '10',
    brief: {...brief, childAges: undefined},
  });
  assert.equal(legacy.brief.childAges, undefined);
  assert.equal(describeChildren(legacy.brief), '2 child(ren), ages unknown');
  assert.throws(
    () =>
      createLead([], ctx, {
        id: 'z',
        customerId: 'c1',
        destination: 'D',
        budget: '10',
        brief: {...brief, productDetails: {disney: {parkDays: '40'}}},
      }),
    /between 1 and 30/,
  );
  assert.throws(
    () =>
      createLead([], ctx, {
        id: 'z',
        customerId: 'c1',
        destination: 'D',
        budget: '10',
        brief: {...brief, productDetails: {disney: {secret: 'x'}}},
      }),
    /Invalid product request field/,
  );
});

test('TASS-02 phone numbers normalize before matching; invalid ones are refused', () => {
  assert.equal(normalizePhone('0034 600-000 101'), '+34600000101');
  assert.equal(normalizePhone(' (+34) 600 000 101 '), '+34600000101');
  assert.equal(normalizePhone(''), '');
  assert.throws(() => normalizePhone('600 000 101'), /international/);
});
test('TASS-02 a new contact creates the customer and a form inquiry; a retry returns the same inquiry', () => {
  const first = submitIntake({leads: []}, t0, req(), new Date('2026-12-04T10:00:00Z'));
  assert.equal(first.status, 'saved');
  const ws = first.workspace,
    lead = ws.leads.at(-1),
    customer = ws.travel.customers.find((c) => c.id === first.customerId);
  assert.equal(lead.source, INTAKE_SOURCE);
  assert.equal(customer.profile.email, 'vega@example.invalid');
  assert.equal(customer.profile.phone, '+34600000999');
  const again = submitIntake(ws, ws.travel, req());
  assert.equal(again.status, 'already-saved');
  assert.equal(again.workspace.leads.length, ws.leads.length);
  assert.equal(again.workspace.travel.customers.length, ws.travel.customers.length);
});
test('TASS-02 one match is proposed, never merged; linking keeps the existing record unchanged', () => {
  const t = saveCustomer(
    t0,
    'c-vega',
    profile({firstName: 'Lucía', lastName: 'Vega', email: 'vega@example.invalid'}),
  );
  const pending = submitIntake({leads: []}, t, req());
  assert.equal(pending.status, 'needs-choice');
  assert.deepEqual(
    pending.matches.map((m) => [m.customer.id, m.by]),
    [['c-vega', ['email']]],
  );
  const linked = submitIntake(
    {leads: []},
    t,
    req({choice: {kind: 'existing', customerId: 'c-vega'}}),
  );
  assert.equal(linked.status, 'saved');
  assert.equal(linked.customerId, 'c-vega');
  assert.equal(linked.workspace.travel.customers.length, t.customers.length);
  assert.deepEqual(
    linked.workspace.travel.customers.find((c) => c.id === 'c-vega'),
    t.customers.find((c) => c.id === 'c-vega'),
  );
  assert.throws(
    () => submitIntake({leads: []}, t, req({choice: {kind: 'existing', customerId: 'c1'}})),
    /no longer matches/,
  );
});
test('TASS-02 a mailbox shared by two families requires choosing one or creating a new customer explicitly', () => {
  let t = saveCustomer(t0, 'c-a', profile({lastName: 'Family A', email: 'family@example.invalid'}));
  t = saveCustomer(
    t,
    'c-b',
    profile({lastName: 'Family B', email: 'family@example.invalid'}),
    true,
  );
  const r = req({
    contact: {
      firstName: 'Marta',
      lastName: 'C',
      email: 'FAMILY@example.invalid',
      phone: '',
      language: 'es',
    },
  });
  const pending = submitIntake({leads: []}, t, r);
  assert.equal(pending.status, 'needs-choice');
  assert.deepEqual(pending.matches.map((m) => m.customer.id).sort(), ['c-a', 'c-b']);
  const created = submitIntake({leads: []}, t, {...r, choice: {kind: 'new'}});
  assert.equal(created.status, 'saved');
  assert.equal(created.workspace.travel.customers.length, t.customers.length + 1);
  assert.equal(contactMatches(created.workspace.travel, 'family@example.invalid', '').length, 3);
});
test('TASS-02 consent and a way to reply are required; nothing is written when refused', () => {
  assert.throws(() => submitIntake({leads: []}, t0, req({consent: false})), /must agree/);
  assert.throws(
    () =>
      submitIntake(
        {leads: []},
        t0,
        req({contact: {firstName: 'A', lastName: '', email: '', phone: '', language: 'es'}}),
      ),
    /email address or a phone/,
  );
});
