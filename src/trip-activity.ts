// MOD-03 · Travel file activity: only what was recorded, at the time it was recorded. Every entry comes from a
// stored timestamp on a real record (receipt, acceptance, status change, review, attachment, publication,
// commission movement, message, completed task). Nothing is inferred, predicted or back-dated: records
// without a timestamp (for example a quote) do not appear, and due dates are not events.
import type {Acceptance} from './application/booking.ts';
import type {ClientPacket} from './client-experience.ts';
import type {CommissionRecord} from './commission-ledger.ts';
import type {Communication} from './customers.ts';
import type {Task} from './followup.ts';
import type {Lead} from './sales.ts';
import type {Service} from './services.ts';
import type {Travel} from './travel.ts';
import type {TripDocument} from './trip-documents.ts';

export type ActivityPanel =
  | 'reservations'
  | 'documents'
  | 'publication'
  | 'commissions'
  | 'activity';
export type TripActivityEntry = {
  at: string;
  kind:
    | 'sales'
    | 'payment'
    | 'service'
    | 'document'
    | 'delivery'
    | 'commission'
    | 'message'
    | 'task';
  title: string;
  detail: string;
  panel: ActivityPanel | null;
};
export type TripActivitySource = {
  travel: Travel;
  leads?: Lead[];
  acceptances?: Acceptance[];
  services?: Service[];
  communications?: Communication[];
  tasks?: Task[];
  tripDocuments?: Pick<TripDocument, 'id' | 'tripId' | 'title' | 'kind' | 'createdAt'>[];
  clientPackets?: ClientPacket[];
  commissionLedger?: CommissionRecord[];
};

const eur = (cents: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(cents / 100);
const valid = (at: string | undefined): at is string => !!at && Number.isFinite(Date.parse(at));

export function tripActivity(src: TripActivitySource, tripId: string): TripActivityEntry[] {
  const out: TripActivityEntry[] = [];
  const add = (at: string | undefined, e: Omit<TripActivityEntry, 'at'>) => {
    if (valid(at)) out.push({at, ...e});
  };
  for (const l of (src.leads ?? []).filter((l) => l.tripId === tripId)) {
    add(l.receivedAt, {
      kind: 'sales',
      title: 'Inquiry received',
      detail: `${l.destination}${l.source ? ' · ' + l.source : ''}`,
      panel: null,
    });
    for (const a of l.archiveHistory ?? [])
      add(a.at, {
        kind: 'sales',
        title: a.action === 'archived' ? 'Inquiry archived' : 'Inquiry restored',
        detail: a.reason,
        panel: null,
      });
  }
  for (const a of (src.acceptances ?? []).filter((a) => a.tripId === tripId))
    add(a.recordedAt, {
      kind: 'sales',
      title: 'Acceptance recorded',
      detail: `${a.optionLabel ? a.optionLabel + ' · ' : ''}revision ${a.revision} · ${eur(a.amountCents)} · ${a.source}`,
      panel: 'reservations',
    });
  const bookings = src.travel.bookings.filter((b) => b.tripId === tripId);
  for (const b of bookings) {
    for (const p of b.payments ?? [])
      add(p.recordedAt, {
        kind: 'payment',
        title: 'Payment recorded',
        detail: `${eur(p.amount)} · ${b.title}${p.reference ? ' · ' + p.reference : ''}`,
        panel: 'reservations',
      });
    for (const r of b.refunds ?? [])
      add(r.recordedAt, {
        kind: 'payment',
        title: 'Refund recorded',
        detail: `${eur(r.amount)} · ${r.reference} for ${r.originalReference} · ${r.reason}`,
        panel: 'reservations',
      });
    for (const h of b.scheduleHistory ?? [])
      add(h.at, {
        kind: 'payment',
        title: 'Payment plan adjusted',
        detail: `${b.title} · ${h.reason}`,
        panel: 'reservations',
      });
  }
  for (const s of (src.services ?? []).filter((s) => s.tripId === tripId)) {
    for (const h of s.history ?? [])
      add(h.at, {
        kind: 'service',
        title: `Service ${h.to}`,
        detail: `${s.title} · ${h.from} → ${h.to}${h.reason ? ' · ' + h.reason : ''}`,
        panel: 'reservations',
      });
    const e = s.confirmationEvidence;
    if (e)
      add(e.reviewedAt, {
        kind: 'service',
        title: 'Confirmation reviewed',
        detail: `${s.title} · ${e.reference}${e.source ? ' · from an attachment' : ''}`,
        panel: 'reservations',
      });
  }
  for (const d of (src.tripDocuments ?? []).filter((d) => d.tripId === tripId))
    add(d.createdAt, {
      kind: 'document',
      title: 'Document attached',
      detail: `${d.title} · ${d.kind}`,
      panel: 'documents',
    });
  for (const p of (src.clientPackets ?? []).filter((p) => p.tripId === tripId))
    add(p.publishedAt, {
      kind: 'delivery',
      title: 'Client pack published',
      detail: `Revision ${p.revision}${p.revoked ? ' · since revoked' : ''}`,
      panel: 'publication',
    });
  const bookingIds = new Set(bookings.map((b) => b.id));
  for (const c of (src.commissionLedger ?? []).filter((c) => bookingIds.has(c.bookingId))) {
    add(c.confirmedAt, {
      kind: 'commission',
      title: 'Commission confirmed',
      detail: `${eur(c.confirmedCents)} · ${c.evidence}`,
      panel: 'commissions',
    });
    for (const r of c.receipts)
      add(r.at, {
        kind: 'commission',
        title: 'Commission received',
        detail: `${eur(r.amountCents)} · ${r.reference}`,
        panel: 'commissions',
      });
    for (const a of c.adjustments ?? [])
      add(a.at, {
        kind: 'commission',
        title: a.kind === 'reversal' ? 'Commission receipt reversed' : 'Commission adjusted',
        detail: `${eur(a.amountCents)} · ${a.reference}`,
        panel: 'commissions',
      });
    if (c.reconciled)
      add(c.reconciled.at, {
        kind: 'commission',
        title: 'Commission reconciled',
        detail: c.reconciled.statementReference,
        panel: 'commissions',
      });
  }
  for (const m of (src.communications ?? []).filter((m) => m.tripId === tripId)) {
    const state = m.state ?? 'recorded';
    add(state === 'recorded' ? (m.recordedAt ?? m.at) : state === 'opened' ? m.openedAt : m.at, {
      kind: 'message',
      title: `Message ${state} (${m.channel})`,
      detail: m.subject || m.summary,
      panel: null,
    });
  }
  for (const t of (src.tasks ?? []).filter((t) => t.tripId === tripId && t.done))
    add(t.completedAt ?? undefined, {
      kind: 'task',
      title: 'Task completed',
      detail: t.title,
      panel: 'activity',
    });
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.title.localeCompare(b.title));
}
