// DEMO-01 · scenario generator contract, counts and same-scenario detection.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateScenario,
  workspaceCounts,
  isSameScenario,
  scenarioKeys,
  SCENARIO_GENERATOR_VERSION,
} from '../src/scenarios.ts';
import {isWorkspaceSnapshot} from '../src/workspace-integrity.ts';
import {initialWorkspace} from '../react-ui/workspace.ts';

const strip = (s) => ({...s, scenario: {...s.scenario, generatedAt: '-'}});
test('every scenario is a valid snapshot with metadata, and the same input gives the same records', () => {
  for (const key of scenarioKeys) {
    const a = generateScenario(key, {
      referenceDate: '2026-12-04',
      now: new Date('2026-12-04T10:00:00Z'),
    });
    const b = generateScenario(key, {
      referenceDate: '2026-12-04',
      now: new Date('2027-01-31T23:59:00Z'),
    });
    assert.ok(isWorkspaceSnapshot(a.snapshot), key);
    assert.deepEqual(strip(a.snapshot), strip(b.snapshot), key);
    assert.deepEqual(a.snapshot.scenario, {
      key,
      generatorVersion: SCENARIO_GENERATOR_VERSION,
      referenceDate: '2026-12-04',
      seed: 1,
      generatedAt: '2026-12-04T10:00:00.000Z',
    });
  }
});
test('empty keeps the public catalog and writes empty collections so nothing falls back to the demo', () => {
  const {snapshot, counts} = generateScenario('empty', {referenceDate: '2026-12-31'});
  assert.ok(snapshot.suppliers.length > 100);
  assert.deepEqual(snapshot.leads, []);
  assert.deepEqual(snapshot.travel, {customers: [], trips: [], bookings: [], items: []});
  assert.ok(Object.values(counts).every((v) => v === 0 || v === false));
});
test("original matches today's reset; samples add five files dated from the reference date", () => {
  const original = generateScenario('original', {referenceDate: '2027-01-01'});
  assert.deepEqual(original.counts, workspaceCounts(initialWorkspace()));
  const samples = generateScenario('original-samples', {referenceDate: '2027-01-01'});
  assert.equal(samples.counts.customers, original.counts.customers + 5);
  assert.ok(
    samples.snapshot.leads
      .filter((l) => l.id.startsWith('sample-'))
      .every((l) => l.receivedAt === '2027-01-01T09:00:00.000Z'),
  );
  assert.match(samples.diagnostics[0], /fixed dates/);
});
test('counts include attachments, payments, archived inquiries and imported research', () => {
  const ws = {
    ...initialWorkspace(),
    importedAt: '2026-12-01T00:00:00Z',
    tripDocuments: [{file: {size: 1200}}, {file: {size: 800}}],
    leads: [
      {
        id: 'a',
        customerId: 'c1',
        destination: 'X',
        budgetCents: 1,
        stage: 'lost',
        tripId: null,
        proposalId: null,
        archive: {reason: 'r', tags: [], at: '2026-01-01', reviewDate: null, previousStage: 'new'},
      },
    ],
  };
  const c = workspaceCounts(ws);
  assert.equal(c.attachments, 2);
  assert.equal(c.attachmentBytes, 2000);
  assert.equal(c.archivedInquiries, 1);
  assert.equal(c.inquiries, 0);
  assert.equal(c.importedResearch, true);
  assert.ok(c.paymentMovements >= 0);
});
test('same scenario only when key, generator version, date and seed all match; bad input is refused', () => {
  const {snapshot} = generateScenario('original', {referenceDate: '2027-01-01'});
  assert.ok(isSameScenario(snapshot.scenario, 'original', '2027-01-01'));
  assert.ok(!isSameScenario(snapshot.scenario, 'original', '2027-01-02'));
  assert.ok(!isSameScenario(snapshot.scenario, 'empty', '2027-01-01'));
  assert.ok(!isSameScenario({...snapshot.scenario, generatorVersion: 0}, 'original', '2027-01-01'));
  assert.ok(!isSameScenario(undefined, 'original', '2027-01-01'));
  assert.throws(() => generateScenario('nope', {referenceDate: '2027-01-01'}), /Unknown/);
  assert.throws(
    () => generateScenario('empty', {referenceDate: '2027-02-30'}),
    /valid reference date/,
  );
});
