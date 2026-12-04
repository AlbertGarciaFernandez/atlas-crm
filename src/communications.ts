// COMMS-01: one composer for the customer file and the communication center. Messages are prepared,
// opened in the operator's own mail or phone app, and then recorded manually. Nothing is sent from here
// and there is no "delivered" state.
import type {Travel} from './travel.ts';
import {addCommunication, profileOf, type Communication} from './customers.ts';
import type {CampaignDraft} from './agency-automation.ts';
import {campaignAudience} from './agency-automation.ts';

export type ComposeInput = {
  id: string;
  customerId: string;
  tripId?: string;
  channel: Communication['channel'];
  subject?: string;
  summary: string;
  requestedBy?: string;
  at: string;
  mode: 'record' | 'prepare';
  acknowledgeShared?: boolean;
};
const norm = (v: string) => v.trim().toLowerCase();

/** Other active customers that share this customer's mailbox or phone for the given channel. */
export function sharedContacts(
  t: Travel,
  customerId: string,
  channel: Communication['channel'],
): string[] {
  const c = t.customers.find((x) => x.id === customerId);
  if (!c || channel === 'note') return [];
  const p = profileOf(c),
    key = channel === 'email' ? norm(p.email) : norm(p.phone).replace(/\s+/g, '');
  if (!key) return [];
  return t.customers
    .filter(
      (o) =>
        o.id !== customerId &&
        profileOf(o).status === 'active' &&
        (channel === 'email'
          ? norm(profileOf(o).email)
          : norm(profileOf(o).phone).replace(/\s+/g, '')) === key,
    )
    .map((o) => o.name);
}
function recipientOf(
  t: Travel,
  customerId: string,
  channel: Communication['channel'],
  acknowledgeShared?: boolean,
): string {
  const c = t.customers.find((x) => x.id === customerId);
  if (!c) throw Error('Customer not found.');
  if (channel === 'note') return '';
  const p = profileOf(c);
  if (p.status !== 'active')
    throw Error('This customer is archived. Reactivate the profile before contacting them.');
  const to = channel === 'email' ? p.email.trim() : p.phone.trim();
  if (!to)
    throw Error(
      channel === 'email'
        ? 'No email on this customer profile.'
        : 'No phone on this customer profile.',
    );
  const shared = sharedContacts(t, customerId, channel);
  if (shared.length && !acknowledgeShared)
    throw Error(
      `This ${channel === 'email' ? 'mailbox' : 'phone'} is shared with ${shared.join(', ')}. Confirm the message is meant for everyone who reads it.`,
    );
  return to;
}
export function composeCommunication(
  rows: Communication[],
  t: Travel,
  input: ComposeInput,
): Communication[] {
  if (
    input.tripId &&
    !t.trips.some((x) => x.id === input.tripId && x.customerId === input.customerId)
  )
    throw Error('The trip must belong to the same customer.');
  if (input.mode === 'prepare' && input.channel === 'note')
    throw Error('Internal notes are recorded, not prepared.');
  const recipient = recipientOf(t, input.customerId, input.channel, input.acknowledgeShared);
  const subject = (input.subject ?? '').trim().slice(0, 250),
    requestedBy = (input.requestedBy ?? '').trim().slice(0, 120);
  const entry: Communication = {
    id: input.id,
    customerId: input.customerId,
    channel: input.channel,
    summary: input.summary,
    at: input.at,
    ...(input.tripId ? {tripId: input.tripId} : {}),
    ...(subject ? {subject} : {}),
    ...(requestedBy ? {requestedBy} : {}),
    ...(recipient ? {recipient} : {}),
    state: input.mode === 'prepare' ? 'prepared' : 'recorded',
    ...(input.mode === 'record' ? {recordedAt: input.at} : {}),
  };
  return addCommunication(rows, t, entry);
}
export function markOpened(rows: Communication[], id: string, at: string): Communication[] {
  const c = rows.find((r) => r.id === id);
  if (!c || c.state !== 'prepared') throw Error('Only a prepared message can be marked as opened.');
  return rows.map((r) => (r.id === id ? {...r, state: 'opened', openedAt: at} : r));
}
/** Record a prepared message as sent by the operator. The frozen draft is checked against the current profile first. */
export function recordPrepared(
  rows: Communication[],
  t: Travel,
  id: string,
  at: string,
  acknowledgeShared = false,
): Communication[] {
  const c = rows.find((r) => r.id === id);
  if (!c || (c.state !== 'prepared' && c.state !== 'opened'))
    throw Error('Only a prepared or opened message can be recorded.');
  const now = recipientOf(t, c.customerId, c.channel, acknowledgeShared);
  if (norm(now) !== norm(c.recipient ?? ''))
    throw Error('The contact details changed after this draft was prepared. Prepare it again.');
  return rows.map((r) => (r.id === id ? {...r, state: 'recorded', recordedAt: at} : r));
}
/** A saved campaign draft checked against today's audience: revoked consent and shared mailboxes are surfaced, never silently kept. */
export function revalidateCampaign(d: CampaignDraft, t: Travel) {
  const now = new Set(campaignAudience(t, d.language).map((c) => c.id)),
    seen = new Map<string, string[]>();
  const eligible = d.recipientIds.filter((id) => now.has(id)),
    dropped = d.recipientIds
      .filter((id) => !now.has(id))
      .map((id) => t.customers.find((c) => c.id === id)?.name ?? id);
  for (const id of eligible) {
    const c = t.customers.find((x) => x.id === id)!,
      k = norm(profileOf(c).email);
    seen.set(k, [...(seen.get(k) ?? []), c.name]);
  }
  return {eligible, dropped, sharedMailboxes: [...seen.values()].filter((v) => v.length > 1)};
}
