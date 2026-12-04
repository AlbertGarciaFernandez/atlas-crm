import type {Travel, Customer} from './travel.ts';
import {profileOf, contactLinks} from './customers.ts';
import type {Proposal} from './documents.ts';
export type Task = {
  id: string;
  customerId: string;
  tripId: string | null;
  title: string;
  due: string;
  priority: 'normal' | 'high';
  done: boolean;
  completedAt: string | null;
};
const date = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
export function createTask(
  rows: Task[],
  travel: Travel,
  input: Omit<Task, 'done' | 'completedAt'>,
): Task[] {
  const title = input.title.trim();
  if (
    !input.id ||
    rows.some((r) => r.id === input.id) ||
    !title ||
    title.length > 180 ||
    !date(input.due) ||
    !['normal', 'high'].includes(input.priority) ||
    !travel.customers.some((c) => c.id === input.customerId)
  )
    throw Error('Invalid task.');
  if (
    input.tripId &&
    !travel.trips.some((t) => t.id === input.tripId && t.customerId === input.customerId)
  )
    throw Error('Task trip must belong to this customer.');
  return [...rows, {...input, title, done: false, completedAt: null}];
}
export function completeTask(rows: Task[], id: string, done: boolean, at: string): Task[] {
  if (
    !rows.some((t) => t.id === id) ||
    typeof done !== 'boolean' ||
    !Number.isFinite(Date.parse(at))
  )
    throw Error('Invalid task update.');
  return rows.map((t) => (t.id === id ? {...t, done, completedAt: done ? at : null} : t));
}
export function taskStatus(t: Task, today: string) {
  if (!date(today)) throw Error('Invalid date.');
  return t.done
    ? 'completed'
    : t.due < today
      ? 'overdue'
      : t.due === today
        ? 'due today'
        : 'upcoming';
}
export type MessageKind = 'follow-up' | 'proposal' | 'payment';
export function draftMessage(
  travel: Travel,
  customer: Customer,
  input: {kind: MessageKind; tripId: string; proposalId?: string},
  proposals: Proposal[],
) {
  const trip = travel.trips.find((t) => t.id === input.tripId && t.customerId === customer.id);
  if (!trip) throw Error('Select a trip belonging to the customer.');
  const p = profileOf(customer),
    spanish = p.language.toLowerCase().startsWith('es'),
    name = p.firstName;
  let subject = '',
    body = '';
  if (input.kind === 'proposal') {
    const quote = proposals.find(
      (q) =>
        q.id === input.proposalId &&
        q.tripId === trip.id &&
        q.status === 'approved' &&
        !q.supersededBy,
    );
    if (!quote) throw Error('Choose a current internally approved proposal.');
    const amount = (quote.amountCents / 100).toFixed(2) + ' EUR';
    subject = spanish
      ? 'Propuesta de viaje · ' + trip.destination
      : 'Travel proposal · ' + trip.destination;
    body = spanish
      ? 'Hola ' +
        name +
        ',\n\nTe comparto nuestra propuesta de ' +
        trip.destination +
        ': ' +
        quote.title +
        '. El importe de referencia es ' +
        amount +
        '. Sujeto a disponibilidad y confirmación de las condiciones. ¿Qué te parece?'
      : 'Hi ' +
        name +
        ',\n\nHere is our proposal for ' +
        trip.destination +
        ': ' +
        quote.title +
        '. The indicative total is ' +
        amount +
        '. Subject to availability and confirmation of terms. What do you think?';
  } else if (input.kind === 'payment') {
    const due = travel.bookings
      .filter((b) => b.tripId === trip.id)
      .reduce((n, b) => n + b.total - b.paid, 0);
    if (due <= 0) throw Error('No outstanding booking balance.');
    subject = spanish
      ? 'Seguimiento de pago · ' + trip.destination
      : 'Payment follow-up · ' + trip.destination;
    body = spanish
      ? 'Hola ' +
        name +
        ',\n\nSegún nuestro registro, queda un saldo pendiente de ' +
        (due / 100).toFixed(2) +
        ' EUR para ' +
        trip.destination +
        '. Si ya has realizado el pago, avísame para revisarlo.'
      : 'Hi ' +
        name +
        ',\n\nOur record shows an outstanding balance of ' +
        (due / 100).toFixed(2) +
        ' EUR for ' +
        trip.destination +
        '. If you have already paid, please let me know so I can check.';
  } else if (input.kind === 'follow-up') {
    subject = spanish ? 'Tu viaje a ' + trip.destination : 'Your trip to ' + trip.destination;
    body = spanish
      ? 'Hola ' +
        name +
        ',\n\n¿Qué tal? Quería hacer seguimiento de tu viaje a ' +
        trip.destination +
        '. ¿Tienes alguna duda o preferencia que quieras comentar?'
      : 'Hi ' +
        name +
        ',\n\nI wanted to follow up on your trip to ' +
        trip.destination +
        '. Are there any questions or preferences you would like to discuss?';
  } else throw Error('Unsupported message template.');
  return {subject, body: body + '\n\nAtlas by Albert'};
}
export function messageLinks(customer: Customer, subject: string, body: string) {
  if (subject.length > 250 || body.length > 4000) throw Error('Message too long.');
  const links = contactLinks(customer);
  return {
    email: links.email
      ? links.email +
        '?subject=' +
        encodeURIComponent(subject) +
        '&body=' +
        encodeURIComponent(body)
      : null,
    whatsapp: links.whatsapp ? links.whatsapp + '?text=' + encodeURIComponent(body) : null,
  };
}
