// DEMO-01 · Scenario generator contract: (key, generator version, reference date, seed) → snapshot, counts,
// diagnostics and metadata. Pure and deterministic: the same input gives the same records and relations.
// The generation time is kept as metadata only. Loading a scenario replaces the workspace through the normal
// versioned commit; this module never writes.
import {seedWorkspace} from './demo-model.ts';
import {seedShowcaseTravel, type Travel} from './travel.ts';
import {seedLeads, isArchived, type Lead} from './sales.ts';
import {addSampleData} from './sample-data.ts';
import {buildStories, storyKeys, type StoryKey, type StoryWorkspace} from './scenario-stories.ts';

export const SCENARIO_GENERATOR_VERSION = 1;
export const scenarioKeys = [
  'empty',
  'original',
  'original-samples',
  'full',
  'disney-universal',
  'cruise',
  'tailor-made',
] as const;
/** Which of the twelve stories each story-based scenario loads (DEMO-02). */
export const scenarioStories: Partial<Record<ScenarioKey, readonly StoryKey[]>> = {
  full: storyKeys,
  'disney-universal': ['orlando', 'paris'],
  cruise: ['mediterranean', 'virgin', 'overdue', 'commission'],
  'tailor-made': ['japan', 'australia', 'mexico'],
};
export type ScenarioKey = (typeof scenarioKeys)[number];
export const scenarioInfo: Record<ScenarioKey, {title: string; description: string}> = {
  empty: {
    title: 'Empty workspace',
    description:
      'No customers, trips, quotes or tasks. The public supplier catalog stays as a reference.',
  },
  original: {
    title: 'Original demo',
    description: 'The built-in synthetic agency: four customers, their trips and bookings.',
  },
  'original-samples': {
    title: 'Original demo with sample files',
    description:
      'The original demo plus five fictional customers with itineraries, quotes and inquiries.',
  },
  full: {
    title: 'Full agency (12 stories)',
    description:
      'Twelve fictional customers covering every stage: new, qualified, quoted, won, lost and archived inquiries, bookings, payments, an overdue balance, commission and a published client pack. Dates are counted from the day you pick.',
  },
  'disney-universal': {
    title: 'Disney & Universal',
    description:
      'Two theme-park families: an Orlando trip with two options and a booking, and a fully paid Disneyland Paris weekend. Dates are counted from the day you pick.',
  },
  cruise: {
    title: 'Cruise specialist',
    description:
      'Four cruise files: a booked Mediterranean cruise with commission, a premium proposal, an overdue balance and a settled commission. Dates are counted from the day you pick.',
  },
  'tailor-made': {
    title: 'Tailor-made',
    description:
      'Three tailor-made files: Japan with a quote and a published client pack, a new Australia inquiry and a qualified Mexico trip. Dates are counted from the day you pick.',
  },
};
export type ScenarioMeta = {
  key: ScenarioKey;
  generatorVersion: number;
  referenceDate: string;
  seed: number;
  generatedAt: string;
};
/** The parts of a workspace a scenario writes. Other collections are written empty so nothing falls back to the seed. */
export type ScenarioSnapshot = ReturnType<typeof seedWorkspace> & {
  travel: Travel;
  leads: Lead[];
  scenario: ScenarioMeta;
  [collection: string]: unknown;
};
const emptyCollections = [
  'travelers',
  'companions',
  'tasks',
  'campaignDrafts',
  'automationHistory',
  'guideEntries',
  'clientPackets',
  'commissionLedger',
  'services',
  'alertReceipts',
  'tripDocuments',
  'communications',
  'sourcingEvidence',
  'proposals',
  'commercialLinks',
  'rules',
  'ruleHistory',
  'acceptances',
] as const;

const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;

export function generateScenario(
  key: ScenarioKey,
  {referenceDate, seed = 1, now = new Date()}: {referenceDate: string; seed?: number; now?: Date},
): {snapshot: ScenarioSnapshot; counts: WorkspaceCounts; diagnostics: string[]} {
  if (!scenarioKeys.includes(key)) throw Error('Unknown demo scenario.');
  if (!isDate(referenceDate)) throw Error('Choose a valid reference date.');
  if (!Number.isSafeInteger(seed) || seed < 1) throw Error('Invalid scenario seed.');
  const scenario: ScenarioMeta = {
    key,
    generatorVersion: SCENARIO_GENERATOR_VERSION,
    referenceDate,
    seed,
    generatedAt: now.toISOString(),
  };
  const base = {
    ...seedWorkspace(),
    ...Object.fromEntries(emptyCollections.map((c) => [c, []])),
  };
  const diagnostics: string[] = [];
  let snapshot: ScenarioSnapshot;
  if (key === 'empty') {
    snapshot = {
      ...base,
      travel: {customers: [], trips: [], bookings: [], items: []},
      leads: [],
      scenario,
    };
  } else if (scenarioStories[key]) {
    const empty = {
      ...base,
      travel: {customers: [], trips: [], bookings: [], items: []},
      leads: [],
    } as unknown as StoryWorkspace;
    snapshot = {
      ...(buildStories(empty, scenarioStories[key], referenceDate, seed) as object),
      scenario,
    } as ScenarioSnapshot;
  } else {
    const travel = seedShowcaseTravel();
    snapshot = {...base, travel, leads: seedLeads(travel), scenario};
    if (key === 'original-samples') {
      // Received times follow the reference date, not the clock, so the same input gives the same records.
      const added = addSampleData(snapshot, travel, new Date(referenceDate + 'T09:00:00Z'));
      snapshot = {...snapshot, ...added};
    }
    diagnostics.push(
      'Trip and payment dates are the fixed dates of the built-in demo; they are not moved to the reference date.',
    );
  }
  return {snapshot, counts: workspaceCounts(snapshot), diagnostics};
}

export type WorkspaceCounts = {
  customers: number;
  trips: number;
  inquiries: number;
  archivedInquiries: number;
  quotes: number;
  bookings: number;
  paymentMovements: number;
  services: number;
  itineraryItems: number;
  tasks: number;
  communications: number;
  commissionRecords: number;
  clientPacks: number;
  attachments: number;
  attachmentBytes: number;
  importedResearch: boolean;
};
type CountableWorkspace = {
  travel?: Travel;
  leads?: Lead[];
  importedAt?: string | null;
  [collection: string]: unknown;
};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** What the workspace holds, counted the way the app shows it (including the seed fallbacks for travel and leads). */
export function workspaceCounts(ws: CountableWorkspace): WorkspaceCounts {
  const travel = ws.travel ?? seedShowcaseTravel(),
    leads = ws.leads ?? seedLeads(travel),
    docs = list(ws.tripDocuments) as {file?: {size?: number}}[];
  return {
    customers: travel.customers.length,
    trips: travel.trips.length,
    inquiries: leads.filter((l) => !isArchived(l)).length,
    archivedInquiries: leads.filter(isArchived).length,
    quotes: list(ws.proposals).length,
    bookings: travel.bookings.length,
    paymentMovements: travel.bookings.reduce(
      (n, b) => n + (b.payments?.length ?? 0) + (b.refunds?.length ?? 0),
      0,
    ),
    services: list(ws.services).length,
    itineraryItems: travel.items.length,
    tasks: list(ws.tasks).length,
    communications: list(ws.communications).length,
    commissionRecords: list(ws.commissionLedger).length,
    clientPacks: list(ws.clientPackets).length,
    attachments: docs.length,
    attachmentBytes: docs.reduce((n, d) => n + (d.file?.size ?? 0), 0),
    importedResearch: !!ws.importedAt,
  };
}

/** True when the workspace was loaded from exactly this scenario input: Load then changes nothing. */
export function isSameScenario(
  current: ScenarioMeta | undefined,
  key: ScenarioKey,
  referenceDate: string,
  seed = 1,
) {
  return (
    !!current &&
    current.key === key &&
    current.generatorVersion === SCENARIO_GENERATOR_VERSION &&
    current.referenceDate === referenceDate &&
    current.seed === seed
  );
}
