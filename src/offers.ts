import type {Proposal} from './documents.ts';
import {createDetailedProposal, type LineInput} from './reservations.ts';
import type {Travel} from './travel.ts';
export type OfferOptionInput = {
  id: string;
  label: string;
  lines: LineInput[];
  inclusions: string;
  exclusions: string;
};
export type OfferInput = {
  groupId: string;
  tripId: string;
  title: string;
  validUntil: string;
  options: OfferOptionInput[];
};
export const presets = {
  cruise: ['Cruise fare', 'Port taxes', 'Transfers', 'Insurance', 'Excursions'],
  parks: ['Hotel', 'Park tickets', 'Flights', 'Transfers', 'Insurance'],
  combined: ['Cruise fare', 'Port taxes', 'Hotel', 'Park tickets', 'Transfers'],
  custom: ['Accommodation', 'Transport', 'Activities', 'Insurance'],
} as const;
function clean(v: string, max: number, required = false) {
  const s = v.trim();
  if (s.length > max || (required && !s)) throw Error('Missing or invalid offer text.');
  return s;
}
function date(v: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}
export function createOffer(rows: Proposal[], travel: Travel, input: OfferInput): Proposal[] {
  const trip = travel.trips.find((t) => t.id === input.tripId);
  if (
    !trip ||
    !input.groupId ||
    rows.some((p) => p.offerGroupId === input.groupId) ||
    input.options.length < 2 ||
    input.options.length > 5 ||
    !date(input.validUntil) ||
    input.validUntil > trip.start
  )
    throw Error('Choose a trip, valid offer expiry and 2–5 alternatives.');
  const title = clean(input.title, 120, true),
    labels = new Set<string>();
  let next = rows;
  for (const o of input.options) {
    const label = clean(o.label, 50, true);
    if (labels.has(label.toLowerCase())) throw Error('Alternative names must be distinct.');
    labels.add(label.toLowerCase());
    next = createDetailedProposal(next, travel, {
      id: o.id,
      tripId: input.tripId,
      title: title + ' · ' + label,
      lines: o.lines,
    });
    next = next.map((p) =>
      p.id === o.id
        ? {
            ...p,
            offerGroupId: input.groupId,
            optionLabel: label,
            validUntil: input.validUntil,
            inclusions: clean(o.inclusions, 2000),
            exclusions: clean(o.exclusions, 2000),
          }
        : p,
    );
  }
  return next;
}
export function offerSummary(rows: Proposal[], groupId: string) {
  const current = rows.filter((p) => p.offerGroupId === groupId && !p.supersededBy);
  if (!current.length) throw Error('Offer not found.');
  const totals = current.map((p) => p.amountCents);
  return {
    current,
    min: Math.min(...totals),
    max: Math.max(...totals),
    ready: current.every((p) => p.status === 'approved'),
  };
}
export function approveOffer(rows: Proposal[], groupId: string) {
  const summary = offerSummary(rows, groupId);
  const ids = new Set(summary.current.map((p) => p.id));
  return rows.map((p) => (ids.has(p.id) ? {...p, status: 'approved' as const} : p));
}
export function offerText(rows: Proposal[], groupId: string, destination: string) {
  const s = offerSummary(rows, groupId);
  if (!s.ready) throw Error('Approve all current alternatives before preparing the comparison.');
  return [
    'ATLAS · TRAVEL OFFER (DEMO)',
    destination,
    'Select ONE alternative; totals are not additive.',
    ...s.current.flatMap((p) => [
      '',
      p.title + ' · revision ' + (p.revision ?? 1),
      'Valid through: ' + (p.validUntil ?? 'Not specified'),
      ...(p.lines ?? []).map(
        (l) =>
          l.quantity +
          ' × ' +
          l.description +
          ' · EUR ' +
          ((l.quantity * l.unitCents) / 100).toFixed(2),
      ),
      'Total EUR ' + (p.amountCents / 100).toFixed(2),
      'Includes: ' + (p.inclusions || 'Not specified'),
      'Excludes: ' + (p.exclusions || 'Not specified'),
    ]),
    'Illustrative quotes only; subject to availability and terms.',
  ].join('\n');
}
