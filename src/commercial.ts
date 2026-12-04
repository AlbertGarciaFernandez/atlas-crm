import {exampleQuote, type Workspace} from './demo-model.ts';
import {inspectDocument, reviewedActivity, addProposal, type Proposal} from './documents.ts';
import {addItem, paymentReminders, type Travel} from './travel.ts';
import {runWorkflow, type Trace} from './workflow.ts';

export type Quote = {supplierId: string; price: string; base: string; gross: string; share: string};
export type Brief = {tripId: string; document: string; quotes: Quote[]; selectedSupplierId: string};
type Option = {
  supplierId: string;
  name: string;
  priceCents: string;
  grossCents: string | null;
  netCents: string | null;
};
export type Review = {
  tripId: string;
  title: string;
  date: string;
  selected: Option;
  options: Option[];
  evidence: {titleLine: number; dateLine: number};
  warnings: string[];
};
type Context = {workspace: Workspace; travel: Travel; brief: Brief; review: Review | null};
function resolveQuote(workspace: Workspace, q: Quote): Option {
  const supplier = workspace.suppliers.find((s) => s.id === q.supplierId && s.kind === 'supplier');
  if (!supplier) throw Error('Select an operational supplier, not a research resource.');
  const result = exampleQuote(q.price, q.base, q.gross, q.share);
  if (result.priceCents > 999999999n) throw Error('Quote exceeds proposal amount limit.');
  return {
    supplierId: supplier.id,
    name: supplier.name,
    priceCents: result.priceCents.toString(),
    grossCents: result.grossCents?.toString() ?? null,
    netCents: result.netCents?.toString() ?? null,
  };
}
export function reviewCommercial(workspace: Workspace, travel: Travel, brief: Brief): Review {
  const trip = travel.trips.find((t) => t.id === brief.tripId);
  if (!trip) throw Error('Trip not found.');
  const d = inspectDocument(brief.document);
  if (!d.title.value || !d.date.value)
    throw Error('Document must contain unambiguous activity and date.');
  if (d.date.value < trip.start || d.date.value > trip.end)
    throw Error('Activity falls outside trip.');
  if (brief.quotes.length !== 2 || new Set(brief.quotes.map((q) => q.supplierId)).size !== 2)
    throw Error('Choose two different suppliers.');
  const options = brief.quotes.map((q) => resolveQuote(workspace, q));
  const selected = options.find((q) => q.supplierId === brief.selectedSupplierId);
  if (!selected) throw Error('Choose one of the compared suppliers explicitly.');
  const warnings = [
    'Manual example quotes: no verified rates or live availability.',
    'Supplier suitability is not determined by commission.',
  ];
  for (const q of options) {
    const s = workspace.suppliers.find((x) => x.id === q.supplierId)!;
    if (s.registration !== 'registered') warnings.push(s.name + ': registration not confirmed.');
    if (s.eligibility !== true)
      warnings.push(s.name + ': Spain eligibility not confirmed or negative.');
    if (q.netCents === null) warnings.push(s.name + ': commission unknown.');
  }
  if (d.amount.issue === 'conflict' || d.amount.issue === 'invalid')
    warnings.push('Document amount requires review; it is not used as quote price.');
  return {
    tripId: trip.id,
    title: d.title.value,
    date: d.date.value,
    selected,
    options,
    evidence: {titleLine: d.title.evidence[0].line, dateLine: d.date.evidence[0].line},
    warnings,
  };
}
export async function commercialWorkflow(workspace: Workspace, travel: Travel, brief: Brief) {
  const initial: Context = {workspace, travel, brief, review: null};
  return runWorkflow(initial, [
    {
      id: 'document-evidence',
      kind: 'deterministic',
      run: (s) => {
        const d = inspectDocument(s.brief.document);
        if (!d.title.value || !d.date.value) throw Error('Document fields missing');
        return {...s};
      },
    },
    {
      id: 'supplier-quote-comparison',
      kind: 'deterministic',
      run: (s) => ({...s, review: reviewCommercial(s.workspace, s.travel, s.brief)}),
    },
    {id: 'human-review-required', kind: 'deterministic', run: (s) => ({...s})},
  ]);
}
export function applyCommercial(
  workspace: Workspace,
  travel: Travel,
  proposals: Proposal[],
  brief: Brief,
  expected: Review,
  approved: boolean,
  id: string,
) {
  if (!approved) throw Error('Human approval required.');
  const actual = reviewCommercial(workspace, travel, brief);
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    throw Error('Review changed. Run comparison again.');
  reviewedActivity(brief.document, {title: actual.title, date: actual.date, approved});
  const amount =
    (BigInt(actual.selected.priceCents) / 100n).toString() +
    '.' +
    (BigInt(actual.selected.priceCents) % 100n).toString().padStart(2, '0');
  const nextProposals = addProposal(
    proposals,
    travel.trips.map((t) => t.id),
    {id, tripId: actual.tripId, title: actual.title, amount},
  );
  const nextTravel = addItem(travel, 'activity-' + id, actual.tripId, actual.date, actual.title);
  return {
    travel: nextTravel,
    proposals: nextProposals,
    commercialLinks: [
      {
        proposalId: id,
        supplierId: actual.selected.supplierId,
        supplierName: actual.selected.name,
        priceCents: actual.selected.priceCents,
        netCents: actual.selected.netCents,
      },
    ],
  };
}
export type Rule = {id: string; name: string; days: number; minCents: number; enabled: boolean};
export type RuleRun = {
  id: string;
  ruleId: string;
  date: string;
  status: 'completed' | 'failed';
  matches: number;
  trace: Trace[];
};
export function validateRule(rule: Rule): Rule {
  if (
    !rule.id ||
    !rule.name.trim() ||
    rule.name.length > 100 ||
    !Number.isInteger(rule.days) ||
    rule.days < 0 ||
    rule.days > 365 ||
    !Number.isSafeInteger(rule.minCents) ||
    rule.minCents < 1 ||
    typeof rule.enabled !== 'boolean'
  )
    throw Error('Invalid reminder rule.');
  return {...rule, name: rule.name.trim()};
}
export async function runReminderRule(travel: Travel, rule: Rule, date: string, id: string) {
  validateRule(rule);
  if (!rule.enabled) throw Error('Rule disabled.');
  const result = await runWorkflow({candidates: [] as ReturnType<typeof paymentReminders>}, [
    {
      id: 'departure-window',
      kind: 'deterministic',
      run: () => ({candidates: paymentReminders(travel, date, rule.days)}),
    },
    {
      id: 'minimum-balance',
      kind: 'deterministic',
      run: (s) => ({candidates: s.candidates.filter((x) => x.outstanding >= rule.minCents)}),
    },
    {id: 'dry-run-only', kind: 'deterministic', run: (s) => ({...s})},
  ]);
  const history: RuleRun = {
    id,
    ruleId: rule.id,
    date,
    status: result.status,
    matches: result.state.candidates.length,
    trace: result.trace,
  };
  return {history, candidates: result.status === 'completed' ? result.state.candidates : []};
}
