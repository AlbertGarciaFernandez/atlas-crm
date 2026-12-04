// Fictional sample agency data: customers, itineraries, quotes and the inquiries they answer.
// Only adds records (ids prefixed "sample-"); never replaces or edits anything already in the workspace.
// No suppliers, no bookings, no payments, no real people: every email ends in example.invalid.
import {addCustomer, addItem, addTrip, type ItemDetails, type Travel} from './travel.ts';
import {approveProposal, type Proposal} from './documents.ts';
import {createDetailedProposal, type LineInput} from './reservations.ts';
import {seedLeads, type Lead} from './sales.ts';
import type {CustomerProfile} from './customers.ts';

type SampleItem = {day: string; title: string; details: ItemDetails; suggested?: boolean};
type SampleQuote = {
  title: string;
  lines: LineInput[];
  approved: boolean;
  inclusions: string;
  exclusions: string;
};
type SampleFile = {
  key: string;
  name: string;
  profile: Omit<CustomerProfile, 'status' | 'origin' | 'newsletterConsent' | 'notes'> & {
    notes?: string;
  };
  destination: string;
  start: string;
  end: string;
  budget: number;
  stage: 'qualified' | 'proposal';
  items: SampleItem[];
  quote: SampleQuote;
};

const d = (time: string, location: string, transport = '', notes = ''): ItemDetails => ({
  time,
  location,
  transport,
  notes,
});
const line = (id: string, description: string, quantity: number, unit: string): LineInput => ({
  id,
  description,
  quantity,
  unit,
});

export const sampleFiles: readonly SampleFile[] = [
  {
    key: 'navarro',
    name: 'Navarro Family (sample)',
    profile: {
      firstName: 'Lucía',
      lastName: 'Navarro',
      email: 'navarro-sample@example.invalid',
      phone: '+34 600 000 101',
      country: 'ES',
      language: 'es',
      preferences: 'Nature, wildlife, two children aged 8 and 11',
      tags: ['family', 'nature'],
    },
    destination: 'Costa Rica · Arenal & Manuel Antonio',
    start: '2027-03-14',
    end: '2027-03-26',
    budget: 9500,
    stage: 'proposal',
    items: [
      {
        day: '2027-03-14',
        title: 'Arrival in San José',
        details: d(
          '16:30',
          'Juan Santamaría airport',
          'Private transfer',
          'Meet and greet at arrivals',
        ),
      },
      {
        day: '2027-03-16',
        title: 'Arenal hanging bridges walk',
        details: d('08:00', 'Arenal', 'Shared shuttle', 'Bring rain jackets'),
      },
      {
        day: '2027-03-18',
        title: 'Hot springs afternoon',
        details: d('15:00', 'La Fortuna', 'Walk from hotel', ''),
      },
      {
        day: '2027-03-21',
        title: 'Drive to Manuel Antonio',
        details: d(
          '09:00',
          'Arenal → Manuel Antonio',
          'Private transfer',
          'About 4.5 hours with a lunch stop',
        ),
      },
      {
        day: '2027-03-23',
        title: 'Manuel Antonio national park guided visit',
        details: d(
          '07:30',
          'Manuel Antonio',
          'Walk',
          'Park closed on Tuesdays: check before confirming',
        ),
        suggested: true,
      },
      {
        day: '2027-03-26',
        title: 'Departure',
        details: d('11:00', 'Juan Santamaría airport', 'Private transfer', ''),
      },
    ],
    quote: {
      title: 'Costa Rica family adventure',
      approved: true,
      inclusions: 'Hotels with breakfast, private transfers, guided visits listed',
      exclusions: 'International flights, travel insurance, meals not listed',
      lines: [
        line('l1', 'Hotel nights Arenal (family room)', 7, '260'),
        line('l2', 'Hotel nights Manuel Antonio (family room)', 5, '310'),
        line('l3', 'Private transfers', 3, '140'),
        line('l4', 'Guided visits per person', 4, '95'),
      ],
    },
  },
  {
    key: 'okafor',
    name: 'Okafor Couple (sample)',
    profile: {
      firstName: 'Ada',
      lastName: 'Okafor',
      email: 'okafor-sample@example.invalid',
      phone: '+34 600 000 102',
      country: 'ES',
      language: 'en',
      preferences: 'Self-drive, photography, quiet guesthouses',
      tags: ['couple', 'road-trip'],
    },
    destination: 'Iceland · Ring Road',
    start: '2027-09-02',
    end: '2027-09-11',
    budget: 7200,
    stage: 'proposal',
    items: [
      {
        day: '2027-09-02',
        title: 'Pick up rental car in Keflavík',
        details: d(
          '14:00',
          'Keflavík airport',
          'Self-drive',
          '4x4 recommended for gravel sections',
        ),
      },
      {
        day: '2027-09-04',
        title: 'South coast waterfalls',
        details: d('09:00', 'Seljalandsfoss · Skógafoss', 'Self-drive', ''),
      },
      {
        day: '2027-09-06',
        title: 'Glacier lagoon boat tour',
        details: d('10:30', 'Jökulsárlón', 'Self-drive', 'Weather dependent'),
        suggested: true,
      },
      {
        day: '2027-09-09',
        title: 'Lake Mývatn nature baths',
        details: d('17:00', 'Mývatn', 'Self-drive', ''),
      },
      {
        day: '2027-09-11',
        title: 'Return car and depart',
        details: d('10:00', 'Keflavík airport', 'Self-drive', ''),
      },
    ],
    quote: {
      title: 'Iceland self-drive, 9 nights',
      approved: false,
      inclusions: 'Guesthouses with breakfast, 4x4 rental with basic insurance, one boat tour',
      exclusions: 'Flights, fuel, optional excursions',
      lines: [
        line('l1', 'Guesthouse nights (double)', 9, '210'),
        line('l2', '4x4 rental days', 9, '135'),
        line('l3', 'Glacier lagoon boat tour per person', 2, '75'),
      ],
    },
  },
  {
    key: 'lindqvist',
    name: 'Lindqvist Friends (sample)',
    profile: {
      firstName: 'Erik',
      lastName: 'Lindqvist',
      email: 'lindqvist-sample@example.invalid',
      phone: '+34 600 000 103',
      country: 'ES',
      language: 'en',
      preferences: 'Food, boat days, four friends sharing',
      tags: ['group', 'food'],
    },
    destination: 'Amalfi Coast · Positano & Ravello',
    start: '2027-06-18',
    end: '2027-06-25',
    budget: 11000,
    stage: 'proposal',
    items: [
      {
        day: '2027-06-18',
        title: 'Transfer from Naples to Positano',
        details: d('13:00', 'Naples airport', 'Private transfer', 'About 90 minutes'),
      },
      {
        day: '2027-06-20',
        title: 'Private boat day to Capri',
        details: d('09:30', 'Positano harbour', 'Boat', 'Lunch on board not included'),
      },
      {
        day: '2027-06-22',
        title: 'Cooking class with local family',
        details: d('10:00', 'Ravello', 'Private transfer', ''),
      },
      {
        day: '2027-06-25',
        title: 'Transfer to Naples',
        details: d('09:00', 'Positano', 'Private transfer', ''),
      },
    ],
    quote: {
      title: 'Amalfi coast for four friends',
      approved: true,
      inclusions: 'Hotel with breakfast, private transfers, boat day, cooking class',
      exclusions: 'Flights, lunches and dinners, city taxes',
      lines: [
        line('l1', 'Hotel nights (two double rooms)', 7, '780'),
        line('l2', 'Private boat day', 1, '1150'),
        line('l3', 'Cooking class per person', 4, '120'),
        line('l4', 'Private transfers', 3, '180'),
      ],
    },
  },
  {
    key: 'moreau',
    name: 'Moreau Family (sample)',
    profile: {
      firstName: 'Claire',
      lastName: 'Moreau',
      email: 'moreau-sample@example.invalid',
      phone: '+34 600 000 104',
      country: 'ES',
      language: 'fr',
      preferences: 'Theme parks, one toddler, step-free access',
      tags: ['family', 'theme-park'],
    },
    destination: 'Paris & Disneyland Paris',
    start: '2027-04-01',
    end: '2027-04-06',
    budget: 4200,
    stage: 'proposal',
    items: [
      {
        day: '2027-04-01',
        title: 'Train to Paris',
        details: d('08:15', 'Madrid Atocha', 'Train', 'Seats together requested'),
      },
      {
        day: '2027-04-02',
        title: 'Disneyland Paris day 1',
        details: d('09:00', 'Disneyland Park', 'Shuttle', 'Stroller rental on site'),
      },
      {
        day: '2027-04-03',
        title: 'Disneyland Paris day 2',
        details: d('09:00', 'Walt Disney Studios Park', 'Shuttle', ''),
      },
      {
        day: '2027-04-05',
        title: 'Seine river cruise',
        details: d('11:00', 'Paris', 'Metro', 'Step-free boarding to confirm'),
        suggested: true,
      },
      {
        day: '2027-04-06',
        title: 'Train home',
        details: d('15:45', 'Paris Gare de Lyon', 'Train', ''),
      },
    ],
    quote: {
      title: 'Paris and Disneyland family break',
      approved: true,
      inclusions: 'Train, hotel with breakfast, 2-day park tickets',
      exclusions: 'Meals in the parks, city taxes, Seine cruise',
      lines: [
        line('l1', 'Rail return per person', 3, '190'),
        line('l2', 'Hotel nights (family room)', 5, '240'),
        line('l3', '2-day park ticket per person', 3, '210'),
      ],
    },
  },
  {
    key: 'haddad',
    name: 'Haddad Couple (sample)',
    profile: {
      firstName: 'Samir',
      lastName: 'Haddad',
      email: 'haddad-sample@example.invalid',
      phone: '+34 600 000 105',
      country: 'ES',
      language: 'es',
      preferences: 'Trekking, lodges, flexible dates',
      tags: ['couple', 'adventure'],
    },
    destination: 'Patagonia · Torres del Paine',
    start: '2027-11-10',
    end: '2027-11-24',
    budget: 14000,
    stage: 'qualified',
    items: [
      {
        day: '2027-11-10',
        title: 'Arrive in Punta Arenas',
        details: d('18:00', 'Punta Arenas', 'Private transfer', ''),
      },
      {
        day: '2027-11-13',
        title: 'W trek day 1',
        details: d('08:00', 'Torres del Paine', 'Guided trek', 'Draft idea, not quoted yet'),
        suggested: true,
      },
    ],
    quote: {
      title: 'Patagonia trekking draft',
      approved: false,
      inclusions: 'Lodges full board, guided W trek, transfers',
      exclusions: 'Flights, park entrance, tips',
      lines: [
        line('l1', 'Lodge nights full board (double)', 12, '640'),
        line('l2', 'Guided W trek per person', 2, '1400'),
      ],
    },
  },
];

export const SAMPLE_PREFIX = 'sample-';
export type SampleWorkspace = {travel?: Travel; proposals?: Proposal[]; leads?: Lead[]};
export const hasSampleData = (travel: Travel) =>
  travel.customers.some((c) => c.id.startsWith(SAMPLE_PREFIX));

/** Add the sample customers, itineraries, quotes and inquiries. Throws if they are already loaded; existing records are untouched. */
export function addSampleData<T extends SampleWorkspace>(
  ws: T,
  travel: Travel,
  now: Date = new Date(),
): T & {travel: Travel; proposals: Proposal[]; leads: Lead[]} {
  if (hasSampleData(travel))
    throw Error('Sample customers, quotes and itineraries are already loaded.');
  const receivedAt = now.toISOString();
  let t = travel,
    proposals = ws.proposals ?? [];
  const leads = [...(ws.leads ?? seedLeads(travel))];
  for (const f of sampleFiles) {
    const cid = SAMPLE_PREFIX + 'c-' + f.key,
      tid = SAMPLE_PREFIX + 't-' + f.key,
      pid = SAMPLE_PREFIX + 'q-' + f.key;
    t = addCustomer(t, cid, f.name);
    t = {
      ...t,
      customers: t.customers.map((c) =>
        c.id === cid
          ? {
              ...c,
              profile: {
                ...f.profile,
                notes: 'Fictional sample record.',
                status: 'active',
                origin: 'sample data',
                newsletterConsent: false,
              },
            }
          : c,
      ),
    };
    t = addTrip(t, tid, cid, f.destination, f.start, f.end);
    f.items.forEach((it, i) => {
      t = addItem(t, `${SAMPLE_PREFIX}i-${f.key}-${i + 1}`, tid, it.day, it.title, it.details);
      if (it.suggested)
        t = {
          ...t,
          items: t.items.map((x) =>
            x.id === `${SAMPLE_PREFIX}i-${f.key}-${i + 1}` ? {...x, suggested: true} : x,
          ),
        };
    });
    proposals = createDetailedProposal(proposals, t, {
      id: pid,
      tripId: tid,
      title: f.quote.title,
      lines: f.quote.lines,
      inclusions: f.quote.inclusions,
      exclusions: f.quote.exclusions,
    });
    if (f.quote.approved) proposals = approveProposal(proposals, pid);
    leads.push({
      id: SAMPLE_PREFIX + 'l-' + f.key,
      customerId: cid,
      destination: f.destination,
      budgetCents: f.budget * 100,
      stage: f.stage,
      tripId: tid,
      proposalId: f.stage === 'proposal' ? pid : null,
      receivedAt,
      source: 'sample data',
    });
  }
  return {...ws, travel: t, proposals, leads};
}
