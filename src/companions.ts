import type {Travel} from './travel.ts';
import {addTraveler, type Traveler} from './reservations.ts';
export type Companion = {
  id: string;
  customerId: string;
  firstName: string;
  lastName: string;
  type: Traveler['type'];
};
const clean = (s: string) => {
  const v = s.trim();
  if (!v || v.length > 100) throw Error('Enter a name up to 100 characters.');
  return v;
};
export function addCompanion(rows: Companion[], travel: Travel, input: Companion): Companion[] {
  if (
    !input.id ||
    rows.some((r) => r.id === input.id) ||
    !travel.customers.some((c) => c.id === input.customerId) ||
    !['adult', 'child', 'infant'].includes(input.type)
  )
    throw Error('Invalid saved companion.');
  return [...rows, {...input, firstName: clean(input.firstName), lastName: clean(input.lastName)}];
}
export function removeCompanion(rows: Companion[], customerId: string, id: string) {
  if (!rows.some((r) => r.id === id && r.customerId === customerId))
    throw Error('Companion not found.');
  return rows.filter((r) => r.id !== id);
}
export function copyCompanion(
  rows: Traveler[],
  companions: Companion[],
  travel: Travel,
  input: {tripId: string; companionId: string; travelerId: string; type: Traveler['type']},
) {
  const t = travel.trips.find((t) => t.id === input.tripId),
    c = companions.find((c) => c.id === input.companionId && c.customerId === t?.customerId);
  if (!t || !c || rows.some((r) => r.tripId === t.id && r.companionId === c.id))
    throw Error('Companion is unavailable or already copied into this trip.');
  const next = addTraveler(rows, travel, {
    id: input.travelerId,
    tripId: t.id,
    firstName: c.firstName,
    lastName: c.lastName,
    type: input.type,
  });
  return next.map((r) => (r.id === input.travelerId ? {...r, companionId: c.id} : r));
}
