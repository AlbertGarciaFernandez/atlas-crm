// Agency commission ledger. Separate from customer collections: nothing here changes a booking's
// paid balance. Statement comparison is a local review aid with fictional data, not accounting.
import type {Travel} from './travel.ts';
import {parseEurCents} from './money.ts';
export type EstimateLink = {proposalId: string; supplierId: string; netCents: string | null};
export type CommissionReceipt = {reference: string; amountCents: number; at: string};
/** adjustment: signed change to the confirmed amount · reversal: undoes part of one receipt. */
export type CommissionAdjustment =
  | {kind: 'adjustment'; reference: string; amountCents: number; reason: string; at: string}
  | {
      kind: 'reversal';
      reference: string;
      amountCents: number;
      originalReference: string;
      reason: string;
      at: string;
    };
export type CommissionReconciliation = {
  statementReference: string;
  references: string[];
  at: string;
};
export type CommissionRecord = {
  bookingId: string;
  confirmedCents: number;
  confirmedAt: string;
  evidence: string;
  expectedAt?: string;
  receipts: CommissionReceipt[];
  adjustments?: CommissionAdjustment[];
  reconciled?: CommissionReconciliation;
};
export type CommissionStatus = 'unconfirmed' | 'confirmed' | 'partial' | 'received' | 'reconciled';

const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const adjustmentsOf = (e: CommissionRecord) => e.adjustments ?? [];
/** Confirmed amount after adjustments. */
export const effectiveConfirmed = (e: CommissionRecord) =>
  e.confirmedCents +
  adjustmentsOf(e)
    .filter((a) => a.kind === 'adjustment')
    .reduce((n, a) => n + a.amountCents, 0);
/** Receipts minus reversals. */
export const netReceived = (e: CommissionRecord) =>
  e.receipts.reduce((n, r) => n + r.amountCents, 0) -
  adjustmentsOf(e)
    .filter((a) => a.kind === 'reversal')
    .reduce((n, a) => n + a.amountCents, 0);
const allReferences = (ledger: CommissionRecord[]) =>
  ledger.flatMap((l) => [
    ...l.receipts.map((r) => ({
      bookingId: l.bookingId,
      reference: r.reference,
      kind: 'receipt' as const,
      amountCents: r.amountCents,
    })),
    ...adjustmentsOf(l).map((a) => ({
      bookingId: l.bookingId,
      reference: a.reference,
      kind: a.kind,
      amountCents: a.amountCents,
    })),
  ]);

export function commissionRows(travel: Travel, links: EstimateLink[], ledger: CommissionRecord[]) {
  return travel.bookings
    .filter((b) => b.proposalId && b.supplierId)
    .map((b) => {
      const link = links.find(
          (l) => l.proposalId === b.proposalId && l.supplierId === b.supplierId,
        ),
        entry = ledger.find((l) => l.bookingId === b.id);
      const raw = link?.netCents,
        estimate =
          raw !== null &&
          raw !== undefined &&
          /^\d+$/.test(raw) &&
          Number.isSafeInteger(Number(raw))
            ? Number(raw)
            : null;
      const received = entry ? netReceived(entry) : 0,
        confirmed = entry ? effectiveConfirmed(entry) : null,
        outstanding = entry ? confirmed! - received : null;
      const status: CommissionStatus = !entry
        ? 'unconfirmed'
        : entry.reconciled
          ? 'reconciled'
          : outstanding === 0 && received > 0
            ? 'received'
            : received > 0
              ? 'partial'
              : 'confirmed';
      return {
        bookingId: b.id,
        tripId: b.tripId,
        title: b.title,
        supplierName: b.supplierName ?? 'Supplier not recorded',
        estimate,
        confirmed,
        received,
        outstanding,
        expectedAt: entry?.expectedAt ?? null,
        status,
        entry,
      };
    });
}
export function confirmCommission(
  travel: Travel,
  ledger: CommissionRecord[],
  input: {bookingId: string; amount: string; evidence: string; at: string; expectedAt?: string},
): CommissionRecord[] {
  const b = travel.bookings.find((b) => b.id === input.bookingId && b.proposalId && b.supplierId),
    evidence = input.evidence.trim();
  if (!b || !evidence || evidence.length > 500 || !Number.isFinite(Date.parse(input.at)))
    throw Error('Record a linked booking and supplier evidence.');
  const cents = parseEurCents(input.amount),
    old = ledger.find((l) => l.bookingId === b.id);
  if (old?.receipts.length || old?.adjustments?.length)
    throw Error('Commission already has receipts; adjustments require reconciliation.');
  if (cents > b.total) throw Error('Commission exceeds recorded booking value.');
  const expectedAt = input.expectedAt?.trim();
  if (expectedAt && !isDate(expectedAt))
    throw Error('Enter a valid expected payment date or leave it empty.');
  return [
    ...ledger.filter((l) => l.bookingId !== b.id),
    {
      bookingId: b.id,
      confirmedCents: cents,
      confirmedAt: input.at,
      evidence,
      ...(expectedAt ? {expectedAt} : {}),
      receipts: [],
    },
  ];
}
function openEntry(ledger: CommissionRecord[], bookingId: string) {
  const entry = ledger.find((l) => l.bookingId === bookingId);
  if (!entry) throw Error('Confirm the commission first.');
  if (entry.reconciled) throw Error('This commission is already reconciled. Nothing was changed.');
  return entry;
}
export function recordCommissionReceipt(
  ledger: CommissionRecord[],
  input: {bookingId: string; amount: string; reference: string; at: string},
): CommissionRecord[] {
  const entry = ledger.find((l) => l.bookingId === input.bookingId),
    reference = input.reference.trim(),
    amountCents = parseEurCents(input.amount);
  if (
    !entry ||
    !reference ||
    reference.length > 100 ||
    amountCents <= 0 ||
    !Number.isFinite(Date.parse(input.at))
  )
    throw Error('Enter a positive receipt for a confirmed commission.');
  const previous = allReferences(ledger).find((r) => r.reference === reference);
  if (previous) {
    if (
      previous.kind === 'receipt' &&
      previous.bookingId === input.bookingId &&
      previous.amountCents === amountCents
    )
      return ledger;
    throw Error('Commission receipt reference already used.');
  }
  openEntry(ledger, input.bookingId);
  if (netReceived(entry) + amountCents > effectiveConfirmed(entry))
    throw Error('Commission receipt exceeds confirmed balance.');
  return ledger.map((l) =>
    l.bookingId === input.bookingId
      ? {...l, receipts: [...l.receipts, {reference, amountCents, at: input.at}]}
      : l,
  );
}
/** Signed change to the confirmed amount ("-20" lowers it), with its own reference and reason. */
export function recordCommissionAdjustment(
  ledger: CommissionRecord[],
  input: {bookingId: string; amount: string; reference: string; reason: string; at: string},
): CommissionRecord[] {
  const raw = input.amount.trim(),
    negative = raw.startsWith('-'),
    magnitude = parseEurCents(negative ? raw.slice(1) : raw.replace(/^\+/, ''), {positive: true}),
    amountCents = negative ? -magnitude : magnitude;
  const reference = input.reference.trim(),
    reason = input.reason.trim();
  if (
    !reference ||
    reference.length > 100 ||
    !reason ||
    reason.length > 500 ||
    !Number.isFinite(Date.parse(input.at))
  )
    throw Error('An adjustment needs a reference, a reason and a valid time.');
  const previous = allReferences(ledger).find((r) => r.reference === reference);
  if (previous) {
    if (
      previous.kind === 'adjustment' &&
      previous.bookingId === input.bookingId &&
      previous.amountCents === amountCents
    )
      return ledger;
    throw Error('Commission reference already used.');
  }
  const entry = openEntry(ledger, input.bookingId),
    next = effectiveConfirmed(entry) + amountCents;
  if (next < 0 || next < netReceived(entry))
    throw Error(
      'The adjusted commission cannot fall below zero or below what was already received.',
    );
  return ledger.map((l) =>
    l.bookingId === input.bookingId
      ? {
          ...l,
          adjustments: [
            ...adjustmentsOf(l),
            {kind: 'adjustment', reference, amountCents, reason, at: input.at},
          ],
        }
      : l,
  );
}
/** Undo part or all of one receipt. The receipt itself stays in the ledger. */
export function reverseCommissionReceipt(
  ledger: CommissionRecord[],
  input: {
    bookingId: string;
    amount: string;
    reference: string;
    originalReference: string;
    reason: string;
    at: string;
  },
): CommissionRecord[] {
  const amountCents = parseEurCents(input.amount, {positive: true}),
    reference = input.reference.trim(),
    reason = input.reason.trim(),
    originalReference = input.originalReference.trim();
  if (
    !reference ||
    reference.length > 100 ||
    !reason ||
    reason.length > 500 ||
    !Number.isFinite(Date.parse(input.at))
  )
    throw Error('A reversal needs a reference, a reason and a valid time.');
  const previous = allReferences(ledger).find((r) => r.reference === reference);
  if (previous) {
    const same = ledger
      .find((l) => l.bookingId === input.bookingId)
      ?.adjustments?.find((a) => a.reference === reference);
    if (
      same?.kind === 'reversal' &&
      same.originalReference === originalReference &&
      same.amountCents === amountCents
    )
      return ledger;
    throw Error('Commission reference already used.');
  }
  const entry = openEntry(ledger, input.bookingId),
    original = entry.receipts.find((r) => r.reference === originalReference);
  if (!original) throw Error('Choose a recorded commission receipt to reverse.');
  const reversed = adjustmentsOf(entry)
    .filter((a) => a.kind === 'reversal' && a.originalReference === originalReference)
    .reduce((n, a) => n + a.amountCents, 0);
  if (reversed + amountCents > original.amountCents)
    throw Error('Reversal exceeds what remains of the original receipt.');
  return ledger.map((l) =>
    l.bookingId === input.bookingId
      ? {
          ...l,
          adjustments: [
            ...adjustmentsOf(l),
            {kind: 'reversal', reference, amountCents, originalReference, reason, at: input.at},
          ],
        }
      : l,
  );
}

export type StatementLine = {
  line: number;
  reference: string;
  amountCents: number | null;
  status: 'matched' | 'amount-differs' | 'not-in-ledger' | 'invalid';
  bookingId?: string;
};
/**
 * Compare a fictional supplier statement (one "reference;amount" per line) with recorded commission
 * receipts. Read-only: it never writes. Ledger receipts absent from the statement are listed as missing.
 */
export function compareStatement(
  ledger: CommissionRecord[],
  text: string,
): {
  lines: StatementLine[];
  missing: {bookingId: string; reference: string; amountCents: number}[];
} {
  const rows = text
    .split('\n')
    .map((l, i) => ({raw: l.trim(), line: i + 1}))
    .filter((r) => r.raw);
  if (rows.length > 500) throw Error('Statements are limited to 500 lines.');
  const receipts = ledger.flatMap((l) => l.receipts.map((r) => ({bookingId: l.bookingId, ...r})));
  const lines = rows.map(({raw, line}): StatementLine => {
    const [ref, amount, ...rest] = raw.split(/[;\t]/).map((s) => s.trim());
    let cents: number | null = null;
    try {
      cents = amount !== undefined && !rest.length ? parseEurCents(amount) : null;
    } catch {
      cents = null;
    }
    if (!ref || cents === null)
      return {line, reference: ref ?? '', amountCents: null, status: 'invalid'};
    const match = receipts.find((r) => r.reference === ref);
    if (!match) return {line, reference: ref, amountCents: cents, status: 'not-in-ledger'};
    return {
      line,
      reference: ref,
      amountCents: cents,
      status: match.amountCents === cents ? 'matched' : 'amount-differs',
      bookingId: match.bookingId,
    };
  });
  const seen = new Set(lines.map((l) => l.reference));
  return {
    lines,
    missing: receipts
      .filter((r) => !seen.has(r.reference))
      .map(({bookingId, reference, amountCents}) => ({bookingId, reference, amountCents})),
  };
}
/** Mark one commission reconciled after a person reviewed the statement. Retrying the same statement is a no-op. */
export function reconcileCommission(
  ledger: CommissionRecord[],
  input: {
    bookingId: string;
    statementReference: string;
    statement: string;
    reviewed: boolean;
    at: string;
  },
): CommissionRecord[] {
  const entry = ledger.find((l) => l.bookingId === input.bookingId),
    statementReference = input.statementReference.trim();
  if (!entry) throw Error('Confirm the commission first.');
  if (!statementReference || statementReference.length > 100)
    throw Error('Enter the statement reference.');
  if (entry.reconciled) {
    if (entry.reconciled.statementReference === statementReference) return ledger;
    throw Error('This commission is already reconciled with another statement.');
  }
  if (input.reviewed !== true || !Number.isFinite(Date.parse(input.at)))
    throw Error('Confirm that you reviewed the statement against the ledger.');
  if (effectiveConfirmed(entry) - netReceived(entry) !== 0 || netReceived(entry) === 0)
    throw Error('Only a fully received commission can be reconciled.');
  const {lines} = compareStatement(ledger, input.statement),
    references = entry.receipts.map((r) => r.reference);
  const unmatched = references.filter(
    (ref) => !lines.some((l) => l.reference === ref && l.status === 'matched'),
  );
  if (unmatched.length)
    throw Error(`The statement does not match receipt(s): ${unmatched.join(', ')}.`);
  return ledger.map((l) =>
    l.bookingId === input.bookingId
      ? {...l, reconciled: {statementReference, references, at: input.at}}
      : l,
  );
}

/** MOD-05 · Where a booking's commission stands for the agency, on the local calendar day `today`. */
export type CommissionStage = 'to-confirm' | 'to-collect' | 'overdue' | 'settled';
type Row = ReturnType<typeof commissionRows>[number];
export function commissionStage(r: Row, today: string): CommissionStage {
  if (r.status === 'unconfirmed') return 'to-confirm';
  if (r.status === 'received' || r.status === 'reconciled') return 'settled';
  return r.expectedAt && r.expectedAt < today ? 'overdue' : 'to-collect';
}
/**
 * Totals, per-supplier figures and expected receipts by month. Estimates only count bookings without a
 * supplier confirmation, so one booking is never counted as both estimated and confirmed.
 */
export function commissionSummary(rows: Row[], bookingTotals: Map<string, number>, today: string) {
  const sum = (xs: number[]) => xs.reduce((n, x) => n + x, 0);
  const open = (r: Row) => (r.outstanding !== null && r.outstanding > 0 ? r.outstanding : 0);
  const unconfirmed = rows.filter((r) => r.status === 'unconfirmed');
  const totals = {
    estimatedUnconfirmed: sum(unconfirmed.map((r) => r.estimate ?? 0)),
    unknownEstimates: unconfirmed.filter((r) => r.estimate === null).length,
    confirmed: sum(rows.map((r) => r.confirmed ?? 0)),
    received: sum(rows.map((r) => r.received)),
    toCollect: sum(rows.map(open)),
    overdue: sum(rows.filter((r) => commissionStage(r, today) === 'overdue').map(open)),
  };
  const suppliers = [...new Set(rows.map((r) => r.supplierName))]
    .map((name) => {
      const own = rows.filter((r) => r.supplierName === name);
      return {
        name,
        bookings: own.length,
        bookingValue: sum(own.map((r) => bookingTotals.get(r.bookingId) ?? 0)),
        estimatedUnconfirmed: sum(
          own.filter((r) => r.status === 'unconfirmed').map((r) => r.estimate ?? 0),
        ),
        confirmed: sum(own.map((r) => r.confirmed ?? 0)),
        received: sum(own.map((r) => r.received)),
        toCollect: sum(own.map(open)),
      };
    })
    .sort((a, b) => b.bookingValue - a.bookingValue || a.name.localeCompare(b.name));
  const months = new Map<string, number>();
  for (const r of rows.filter((r) => open(r) > 0)) {
    const key = !r.expectedAt
      ? 'No date'
      : r.expectedAt < today
        ? 'Overdue'
        : r.expectedAt.slice(0, 7);
    months.set(key, (months.get(key) ?? 0) + open(r));
  }
  const order = (k: string) => (k === 'Overdue' ? '0' : k === 'No date' ? '9' : k);
  const expected = [...months]
    .map(([month, cents]) => ({month, cents}))
    .sort((a, b) => order(a.month).localeCompare(order(b.month)));
  return {totals, suppliers, expected};
}
