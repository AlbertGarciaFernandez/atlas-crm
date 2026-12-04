import {parseEurCents} from './money.ts';
export type Evidence = {value: string; line: number; excerpt: string};
export type Field = {
  value: string | null;
  evidence: Evidence[];
  issue: 'missing' | 'conflict' | 'invalid' | null;
};
const rules = {
  title: /^(?:activity|actividad|service|servicio|title|título)\s*:\s*(.+)$/i,
  date: /^(?:date|fecha|activity date|fecha de actividad)\s*:\s*(.+)$/i,
  reference:
    /^(?:booking reference|confirmation reference|reference|localizador|referencia de reserva|referencia)\s*:\s*(.+)$/i,
  supplier: /^(?:supplier|proveedor)\s*:\s*(.+)$/i,
  amount: /^(?:total eur|total \(eur\)|importe eur)\s*:\s*(.+)$/i,
};
function isDate(s: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
/** Non-negative EUR amount in cents; see src/money.ts for the shared contract. */
export function euroCents(s: string): number {
  return parseEurCents(s);
}
function validAmount(s: string) {
  try {
    euroCents(s);
    return true;
  } catch {
    return false;
  }
}
function field(lines: string[], rule: RegExp, valid: (s: string) => boolean): Field {
  const evidence: Evidence[] = [];
  lines.forEach((excerpt, i) => {
    const match = excerpt.trim().match(rule);
    if (match) evidence.push({value: match[1].trim(), line: i + 1, excerpt});
  });
  if (!evidence.length) return {value: null, evidence, issue: 'missing'};
  if (new Set(evidence.map((e) => e.value)).size > 1)
    return {value: null, evidence, issue: 'conflict'};
  const value = evidence[0].value;
  return valid(value) ? {value, evidence, issue: null} : {value: null, evidence, issue: 'invalid'};
}
export function inspectDocument(text: string) {
  if (typeof text !== 'string' || !text.trim() || text.length > 20000)
    throw Error('Provide 1–20,000 characters of text.');
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  return {
    title: field(lines, rules.title, (s) => s.length > 0 && s.length <= 180),
    date: field(lines, rules.date, isDate),
    amount: field(lines, rules.amount, validAmount),
    reference: field(lines, rules.reference, (s) => s.length > 0 && s.length <= 100),
    supplier: field(lines, rules.supplier, (s) => s.length > 0 && s.length <= 180),
  };
}
export function reviewedActivity(
  text: string,
  review: {title: string; date: string; approved: boolean},
) {
  if (review.approved !== true) throw Error('Human approval required.');
  const result = inspectDocument(text);
  if (
    result.title.value !== review.title ||
    result.date.value !== review.date ||
    !review.title ||
    !review.date
  )
    throw Error('Only unambiguous extracted activity fields can be applied.');
  return {title: review.title, date: review.date};
}
export type ProposalLine = {id: string; description: string; quantity: number; unitCents: number};
export type Proposal = {
  offerGroupId?: string;
  optionLabel?: string;
  validUntil?: string;
  inclusions?: string;
  exclusions?: string;
  lines?: ProposalLine[];
  revision?: number;
  supersedes?: string;
  supersededBy?: string;
  id: string;
  tripId: string;
  title: string;
  amountCents: number;
  status: 'draft' | 'approved';
};
export function addProposal(
  rows: Proposal[],
  tripIds: string[],
  input: {id: string; tripId: string; title: string; amount: string},
): Proposal[] {
  const title = input.title.trim();
  if (
    !input.id ||
    rows.some((p) => p.id === input.id) ||
    !tripIds.includes(input.tripId) ||
    !title ||
    title.length > 180
  )
    throw Error('Invalid proposal.');
  return [
    ...rows,
    {
      id: input.id,
      tripId: input.tripId,
      title,
      amountCents: parseEurCents(input.amount, {positive: true}),
      status: 'draft',
    },
  ];
}
export function approveProposal(rows: Proposal[], id: string): Proposal[] {
  if (!rows.some((p) => p.id === id && p.status === 'draft' && !p.supersededBy))
    throw Error('Draft proposal not found.');
  return rows.map((p) => (p.id === id ? {...p, status: 'approved'} : p));
}
export function proposalText(p: Proposal, destination: string) {
  if (p.status !== 'approved' || p.supersededBy) throw Error('Approve the proposal before export.');
  return [
    'ATLAS CRM — DEMO PROPOSAL',
    'Destination: ' + destination,
    'Description: ' + p.title,
    ...(p.lines ?? []).map(
      (l) =>
        l.quantity +
        ' × ' +
        l.description +
        ' · EUR ' +
        ((l.quantity * l.unitCents) / 100).toFixed(2),
    ),
    'Total: EUR ' + (p.amountCents / 100).toFixed(2),
    'Illustrative only. No confirmed availability or booking.',
  ].join('\n');
}
