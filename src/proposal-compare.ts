// MOD-04 · Read-only view of quotes: state, version chain and line-by-line comparison. Totals are the
// stored ones; nothing here edits a quote, and alternatives are never added together.
import type {Proposal} from './documents.ts';

export type QuoteState =
  | 'draft'
  | 'approved'
  | 'expired'
  | 'superseded'
  | 'booked'
  | 'not selected';
type Booked = {proposalId?: string};

export function quoteState(
  rows: Proposal[],
  bookings: Booked[],
  p: Proposal,
  today: string,
): QuoteState {
  if (bookings.some((b) => b.proposalId === p.id)) return 'booked';
  if (p.supersededBy) return 'superseded';
  const sibling =
    p.offerGroupId &&
    bookings.some((b) =>
      rows.some((q) => q.id === b.proposalId && q.offerGroupId === p.offerGroupId),
    );
  if (sibling) return 'not selected';
  if (p.validUntil && p.validUntil < today) return 'expired';
  return p.status;
}
/** Every revision of the same quote, oldest first. */
export function quoteVersions(rows: Proposal[], id: string): Proposal[] {
  let first = rows.find((p) => p.id === id);
  if (!first) throw Error('Quote not found.');
  const seen = new Set<string>();
  while (first.supersedes && !seen.has(first.id)) {
    seen.add(first.id);
    const previous: Proposal | undefined = rows.find((p) => p.id === first!.supersedes);
    if (!previous) break;
    first = previous;
  }
  const chain = [first];
  while (chain.length <= rows.length) {
    const next = rows.find((p) => p.id === chain[chain.length - 1].supersededBy);
    if (!next) break;
    chain.push(next);
  }
  return chain;
}
const byDescription = (p: Proposal) => {
  const totals = new Map<string, number>();
  for (const l of p.lines ?? [])
    totals.set(l.description, (totals.get(l.description) ?? 0) + l.quantity * l.unitCents);
  return totals;
};
/** Lines matched by description; null means that quote does not have the line. */
export function compareQuotes(a: Proposal, b: Proposal) {
  if (a.tripId !== b.tripId) throw Error('Compare quotes of the same travel file.');
  const left = byDescription(a),
    right = byDescription(b);
  return {
    lines: [...new Set([...left.keys(), ...right.keys()])].map((description) => ({
      description,
      a: left.get(description) ?? null,
      b: right.get(description) ?? null,
    })),
    difference: b.amountCents - a.amountCents,
  };
}
