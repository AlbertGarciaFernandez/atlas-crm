import type {Page, TripPanel} from './route.ts';

// Every existing hash belongs to one workspace area; no new routes are implied.
export const areas = {
  Home: ['overview'],
  'Sales & CRM': ['inquiries', 'sales', 'proposals', 'customers'],
  'Travel Operations': ['calendar', 'tasks', 'alerts', 'trips', 'bookings', 'portal'],
  'Commercial Intelligence': ['suppliers', 'pricing'],
  Finance: ['commission-ledger'],
  'Communication & Marketing': ['communications', 'campaigns'],
  Automation: ['agency-automation'],
  Intelligence: ['copilot', 'analytics', 'documents'],
  Settings: ['settings'],
} as const satisfies Record<string, readonly Page[]>;

/** Addresses kept for links and bookmarks that open a tab of another screen instead of their own menu entry. */
export const tabAddresses = {
  intake: 'Sales & CRM',
  archive: 'Sales & CRM',
  commercial: 'Commercial Intelligence',
  rules: 'Automation',
  automation: 'Automation',
  reminders: 'Automation',
} as const satisfies Partial<Record<Page, string>>;
export const moduleArea = new Map<Page, string>([
  ...Object.entries(areas).flatMap(([area, pages]) => pages.map((page) => [page, area] as const)),
  ...(Object.entries(tabAddresses) as [Page, string][]),
]);
export const moduleLabels: Record<Page, string> = {
  overview: 'Overview',
  customers: 'Customers',
  inquiries: 'Inquiry inbox',
  intake: 'Customer request form',
  sales: 'Sales pipeline',
  archive: 'Archived inquiries',
  tasks: 'Tasks & follow-up',
  communications: 'Communication center',
  campaigns: 'Campaign drafts',
  'agency-automation': 'Automation center',
  alerts: 'Alerts & deadlines',
  calendar: 'Agency calendar',
  trips: 'Trips & itineraries',
  bookings: 'Bookings & payments',
  portal: 'Traveler portal',
  analytics: 'Business intelligence',
  'commission-ledger': 'Commission ledger',
  suppliers: 'Supplier intelligence',
  documents: 'Document intelligence',
  pricing: 'Pricing & commissions',
  commercial: 'Commercial workflow',
  proposals: 'Proposals',
  copilot: 'Atlas Copilot',
  rules: 'Payment reminder rules',
  automation: 'Supplier data checks',
  reminders: 'Payment reminders',
  settings: 'Settings',
};
export const tripPanelLabel: Record<TripPanel, string> = {
  overview: 'Overview',
  travelers: 'Travelers',
  sourcing: 'Suppliers',
  quotes: 'Quotes',
  reservations: 'Reservations & payments',
  itinerary: 'Itinerary',
  documents: 'Documents',
  commissions: 'Commissions',
  guide: 'Destination guide',
  publication: 'Client pack',
  copilot: 'Copilot',
  activity: 'Activity',
};
