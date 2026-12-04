import type {Travel} from './travel.ts';
import type {Lead} from './sales.ts';
import {isArchived} from './sales.ts';
import type {Task} from './followup.ts';
import {createTask} from './followup.ts';
import {deriveAlerts} from './alerts.ts';
import type {Service} from './services.ts';
import type {Communication} from './customers.ts';
import {profileOf} from './customers.ts';
export type Candidate = {
  id: string;
  customerId: string;
  tripId: string | null;
  title: string;
  due: string;
  priority: 'normal' | 'high';
  reason: string;
};
const date = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export function automationCandidates(
  travel: Travel,
  leads: Lead[],
  services: Service[],
  tasks: Task[],
  today: string,
  days: number,
): Candidate[] {
  if (!date(today) || !Number.isInteger(days) || days < 0 || days > 90)
    throw Error('Invalid simulation window.');
  const rows: Candidate[] = [];
  for (const l of leads.filter(
    (l) =>
      l.stage === 'new' && !isArchived(l) && l.receivedAt && l.receivedAt.slice(0, 10) <= today,
  )) {
    rows.push({
      id: 'auto:inquiry:' + l.id,
      customerId: l.customerId,
      tripId: l.tripId,
      title: 'Qualify ' + l.destination,
      due: today,
      priority: 'normal',
      reason: 'New inquiry without qualification',
    });
  }
  for (const a of deriveAlerts(travel, services, [], today, days)) {
    rows.push({
      id: 'auto:' + a.id,
      customerId: a.customerId,
      tripId: a.tripId,
      title: a.title.slice(0, 180),
      due: a.due,
      priority: a.severity,
      reason: a.kind === 'payment' ? 'Outstanding installment' : 'Pending service confirmation',
    });
  }
  return rows
    .filter((r) => !tasks.some((t) => t.id === r.id))
    .sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}
export function applyCandidates(
  travel: Travel,
  leads: Lead[],
  services: Service[],
  tasks: Task[],
  today: string,
  days: number,
  selected: Candidate[],
) {
  if (
    !selected.length ||
    selected.length > 100 ||
    new Set(selected.map((r) => r.id)).size !== selected.length
  )
    throw Error('Select 1–100 distinct actions.');
  const current = automationCandidates(travel, leads, services, tasks, today, days);
  let next = tasks;
  for (const r of selected) {
    const fresh = current.find((x) => x.id === r.id);
    if (!fresh || JSON.stringify(fresh) !== JSON.stringify(r))
      throw Error('Review changed; simulate again.');
    const {reason, ...task} = fresh;
    next = createTask(next, travel, task);
  }
  return next;
}
export function communicationTimeline(
  travel: Travel,
  rows: Communication[],
  query: string,
  channel: string,
) {
  const q = query.trim().toLowerCase();
  return rows
    .filter(
      (r) =>
        (channel === 'all' || r.channel === channel) &&
        [travel.customers.find((c) => c.id === r.customerId)?.name, r.summary]
          .join(' ')
          .toLowerCase()
          .includes(q),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
}
export function campaignAudience(travel: Travel, language: string) {
  // Consent is a local recorded flag, not proof of legal consent or a deliverability check.
  return travel.customers
    .filter((c) => {
      const p = profileOf(c);
      return (
        p.status === 'active' &&
        p.newsletterConsent &&
        !!p.email &&
        (language === 'all' || p.language === language)
      );
    })
    .map((c) => ({id: c.id, name: c.name, email: profileOf(c).email}));
}
export type CampaignDraft = {
  id: string;
  title: string;
  subject: string;
  body: string;
  language: string;
  recipientIds: string[];
  createdAt: string;
};
export function createCampaignDraft(rows: CampaignDraft[], travel: Travel, input: CampaignDraft) {
  if (
    !input.id ||
    rows.some((r) => r.id === input.id) ||
    !input.title.trim() ||
    input.title.length > 180 ||
    !input.subject.trim() ||
    input.subject.length > 250 ||
    !input.body.trim() ||
    input.body.length > 4000 ||
    !Number.isFinite(Date.parse(input.createdAt)) ||
    !input.recipientIds.length ||
    new Set(input.recipientIds).size !== input.recipientIds.length
  )
    throw Error('Invalid campaign draft.');
  const allowed = new Set(campaignAudience(travel, input.language).map((c) => c.id));
  if (input.recipientIds.some((id) => !allowed.has(id)))
    throw Error('Recipient is no longer eligible. Review consent and audience.');
  return [...rows, {...input, recipientIds: [...input.recipientIds]}];
}

/** AUTO-02: one local history per action/source key. Nothing here schedules, sends or contacts anyone. */
export type AutomationState = 'simulated' | 'reviewed' | 'applied' | 'rejected';
export type AutomationEntry = {
  key: string;
  title: string;
  reason: string;
  due: string;
  state: AutomationState;
  simulatedAt: string;
  reviewedAt?: string;
  appliedAt?: string;
  rejectedAt?: string;
  note?: string;
  noLongerApplies?: string;
};
const finalStates: AutomationState[] = ['applied', 'rejected'];
const at = (v: string) => {
  if (!Number.isFinite(Date.parse(v))) throw Error('Invalid automation time.');
  return v;
};
/** Record a simulation. Open entries that the new simulation no longer produces are marked, not deleted or rejected. */
export function recordSimulation(
  history: AutomationEntry[],
  candidates: Candidate[],
  when: string,
): AutomationEntry[] {
  at(when);
  const keys = new Set(candidates.map((c) => c.id));
  const next = history.map((h) =>
    finalStates.includes(h.state)
      ? h
      : keys.has(h.key)
        ? (({noLongerApplies: _, ...rest}) => rest)(h)
        : h.noLongerApplies
          ? h
          : {...h, noLongerApplies: when},
  );
  for (const c of candidates) {
    const i = next.findIndex((h) => h.key === c.id);
    if (i < 0)
      next.push({
        key: c.id,
        title: c.title,
        reason: c.reason,
        due: c.due,
        state: 'simulated',
        simulatedAt: when,
      });
    else if (!finalStates.includes(next[i].state))
      next[i] = {...next[i], title: c.title, reason: c.reason, due: c.due, simulatedAt: when};
  }
  return next;
}
function transition(
  history: AutomationEntry[],
  keys: string[],
  to: 'reviewed' | 'rejected',
  when: string,
  note = '',
): AutomationEntry[] {
  at(when);
  if (!keys.length || new Set(keys).size !== keys.length) throw Error('Select distinct actions.');
  const clean = note.trim().slice(0, 500);
  if (to === 'rejected' && !clean) throw Error('Give a reason for rejecting.');
  for (const k of keys) {
    const h = history.find((x) => x.key === k);
    if (!h) throw Error('Simulate before reviewing.');
    if (finalStates.includes(h.state))
      throw Error(`"${h.title}" is already ${h.state}. Nothing was changed.`);
  }
  return history.map((h) =>
    keys.includes(h.key)
      ? {
          ...h,
          state: to,
          ...(to === 'reviewed' ? {reviewedAt: when} : {rejectedAt: when, note: clean}),
        }
      : h,
  );
}
export const reviewAutomation = (history: AutomationEntry[], keys: string[], when: string) =>
  transition(history, keys, 'reviewed', when);
export const rejectAutomation = (
  history: AutomationEntry[],
  keys: string[],
  when: string,
  note: string,
) => transition(history, keys, 'rejected', when, note);
/** Revalidate against the current sources, record the tasks and mark them applied. Repeating it never records twice. */
export function applyAutomation(
  travel: Travel,
  leads: Lead[],
  services: Service[],
  tasks: Task[],
  history: AutomationEntry[],
  today: string,
  days: number,
  selected: Candidate[],
  when: string,
): {tasks: Task[]; history: AutomationEntry[]} {
  at(when);
  for (const c of selected) {
    const h = history.find((x) => x.key === c.id);
    if (!h) throw Error('Simulate before applying.');
    if (finalStates.includes(h.state))
      throw Error(`"${h.title}" is already ${h.state}. Nothing was changed.`);
  }
  const nextTasks = applyCandidates(travel, leads, services, tasks, today, days, selected);
  const keys = selected.map((c) => c.id);
  return {
    tasks: nextTasks,
    history: history.map((h) =>
      keys.includes(h.key)
        ? {...h, state: 'applied', reviewedAt: h.reviewedAt ?? when, appliedAt: when}
        : h,
    ),
  };
}
