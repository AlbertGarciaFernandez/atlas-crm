import {serviceKinds} from './services.ts';

export class InvalidWorkspaceError extends Error {
  constructor() {
    super(
      'Unreadable or unsupported local workspace. No data was changed. Keep this browser profile and seek recovery assistance; do not clear site data.',
    );
  }
}
const collections = [
  'travelers',
  'companions',
  'tasks',
  'campaignDrafts',
  'guideEntries',
  'clientPackets',
  'commissionLedger',
  'services',
  'alertReceipts',
  'tripDocuments',
  'leads',
  'communications',
  'sourcingEvidence',
  'proposals',
  'commercialLinks',
  'rules',
  'ruleHistory',
  'acceptances',
  'automationHistory',
] as const;
function record(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype
  );
}
function records(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every(record);
}
function strings(row: Record<string, unknown>, ...keys: string[]) {
  return keys.every((key) => typeof row[key] === 'string' && row[key] !== '');
}
function finiteCents(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function date(value: unknown) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function isWorkspaceSnapshot(raw: unknown): boolean {
  if (
    !record(raw) ||
    raw.version !== 1 ||
    !records(raw.suppliers) ||
    raw.suppliers.some((row) => !strings(row, 'id', 'name') || typeof row.category !== 'string')
  )
    return false;
  if (collections.some((key) => raw[key] !== undefined && !records(raw[key]))) return false;
  if (
    records(raw.services) &&
    raw.services.some(
      (s) =>
        !strings(s, 'id', 'tripId', 'title') ||
        !date(s.date) ||
        !date(s.deadline) ||
        typeof s.reference !== 'string' ||
        typeof s.notes !== 'string' ||
        (s.bookingId !== null && typeof s.bookingId !== 'string') ||
        !serviceKinds.some((kind) => kind === s.kind) ||
        !['planned', 'reserved', 'confirmed', 'issued', 'cancelled'].some(
          (status) => status === s.status,
        ),
    )
  )
    return false;
  const t = raw.travel;
  if (t === undefined) return true;
  return (
    record(t) &&
    records(t.customers) &&
    t.customers.every((row) => strings(row, 'id', 'name')) &&
    records(t.trips) &&
    t.trips.every(
      (row) => strings(row, 'id', 'customerId', 'destination') && date(row.start) && date(row.end),
    ) &&
    records(t.bookings) &&
    t.bookings.every(
      (row) =>
        strings(row, 'id', 'tripId', 'title') && finiteCents(row.total) && finiteCents(row.paid),
    ) &&
    records(t.items) &&
    t.items.every((row) => strings(row, 'id', 'tripId', 'title') && date(row.date))
  );
}
export function requireWorkspaceSnapshot<T>(raw: T): T {
  if (!isWorkspaceSnapshot(raw)) throw new InvalidWorkspaceError();
  return raw;
}
