import {compareItems, itemStatus, type Travel} from './travel.ts';
import type {Proposal} from './documents.ts';
import type {TripDocument} from './trip-documents.ts';
export const guideKinds = [
  'visit',
  'restaurant',
  'transport',
  'practical',
  'hotel',
  'other',
] as const;
export type GuideEntry = {
  id: string;
  tripId: string;
  kind: (typeof guideKinds)[number];
  title: string;
  location: string;
  description: string;
  sourceUrl: string;
  checkedOn: string;
  template?: {id: string; name: string; copiedOn: string};
  verified?: boolean;
};
export type ClientPacket = {
  coverImage?: string;
  tripId: string;
  destination: string;
  start: string;
  end: string;
  revision: number;
  publishedAt: string;
  revoked: boolean;
  proposal: {
    title: string;
    total: number;
    revision: number;
    validUntil: string;
    inclusions: string;
    exclusions: string;
    lines: {description: string; quantity: number; unitCents: number}[];
  }[];
  itinerary: {
    date: string;
    title: string;
    time?: string;
    location?: string;
    transport?: string;
    notes?: string;
    status?: 'planned' | 'confirmed' | 'suggested';
  }[];
  guide: (Omit<GuideEntry, 'id' | 'tripId' | 'template' | 'verified'> & {unverified?: true})[];
  payments: {title: string; total: number; paid: number}[];
  documents: {title: string; fileName: string; file: Blob}[];
};
const clean = (s: string, max: number, required = false) => {
  const v = s.trim();
  if (v.length > max || (required && !v)) throw Error('Missing or invalid guide field.');
  return v;
};
const date = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export function saveGuide(rows: GuideEntry[], travel: Travel, input: GuideEntry) {
  if (
    !input.id ||
    !travel.trips.some((t) => t.id === input.tripId) ||
    !guideKinds.includes(input.kind) ||
    (input.checkedOn && !date(input.checkedOn)) ||
    rows.some((r) => r.id === input.id && r.tripId !== input.tripId)
  )
    throw Error('Invalid guide entry.');
  let sourceUrl = '';
  if (input.sourceUrl.trim()) {
    let url: URL;
    try {
      url = new URL(input.sourceUrl);
    } catch {
      throw Error('Use an HTTPS source URL.');
    }
    if (url.protocol !== 'https:' || url.username || url.password)
      throw Error('Use an HTTPS source URL.');
    sourceUrl = url.href;
  }
  const r = {
    ...input,
    title: clean(input.title, 180, true),
    location: clean(input.location, 250),
    description: clean(input.description, 2000, true),
    sourceUrl,
  };
  return [...rows.filter((x) => x.id !== input.id), r];
}
/** PACK-02: a few synthetic, generic templates. They are copied into a trip, never linked, so editing a copy never changes the template or a reviewed pack. */
export type GuideTemplate = {
  id: string;
  name: string;
  kind: GuideEntry['kind'];
  title: string;
  description: string;
  source: string;
  checkedOn: string;
};
export const guideTemplates: readonly GuideTemplate[] = [
  {
    id: 'tpl-arrival',
    name: 'Arrival day checklist',
    kind: 'practical',
    title: 'Arrival day: what to have at hand',
    description:
      'Keep passports, booking references and the first night address together. Allow time for immigration and luggage before any planned activity.',
    source: 'Atlas demo template (synthetic)',
    checkedOn: '2026-11-01',
  },
  {
    id: 'tpl-transfer',
    name: 'Airport transfer',
    kind: 'transport',
    title: 'Getting from the airport',
    description:
      'Confirm the pickup point and contact number with the transfer provider the day before. If no transfer is booked, check official taxi ranks on arrival.',
    source: 'Atlas demo template (synthetic)',
    checkedOn: '2026-11-01',
  },
  {
    id: 'tpl-family-park',
    name: 'Theme park day',
    kind: 'visit',
    title: 'Planning a theme park day with children',
    description:
      'Arrive before opening, plan rest breaks and agree a meeting point. Check opening hours and ride restrictions on the official site before the day.',
    source: 'Atlas demo template (synthetic)',
    checkedOn: '2026-11-01',
  },
  {
    id: 'tpl-dining',
    name: 'Dining reservations',
    kind: 'restaurant',
    title: 'Booking restaurants in advance',
    description:
      'Popular restaurants fill weeks ahead. Note dietary needs when booking and keep the confirmation with your travel documents.',
    source: 'Atlas demo template (synthetic)',
    checkedOn: '2026-11-01',
  },
];
export function copyGuideTemplate(
  rows: GuideEntry[],
  travel: Travel,
  input: {templateId: string; tripId: string; id: string; copiedOn: string},
): GuideEntry[] {
  const t = guideTemplates.find((x) => x.id === input.templateId);
  if (!t) throw Error('Guide template not found.');
  if (!date(input.copiedOn)) throw Error('Invalid copy date.');
  if (rows.some((r) => r.tripId === input.tripId && r.template?.id === t.id))
    throw Error('This template is already copied into this trip. Edit the existing copy instead.');
  const entry: GuideEntry = {
    id: input.id,
    tripId: input.tripId,
    kind: t.kind,
    title: t.title,
    location: '',
    description: t.description,
    sourceUrl: '',
    checkedOn: t.checkedOn,
    template: {id: t.id, name: t.name, copiedOn: input.copiedOn},
    verified: false,
  };
  return saveGuide(rows, travel, entry);
}
export function removeGuide(rows: GuideEntry[], tripId: string, id: string) {
  if (!rows.some((r) => r.tripId === tripId && r.id === id)) throw Error('Guide entry not found.');
  return rows.filter((r) => r.id !== id);
}
export type PacketInput = {
  services?: {id: string; status: string}[];
  travel: Travel;
  proposals: Proposal[];
  guide: GuideEntry[];
  documents: TripDocument[];
  existing: ClientPacket[];
  tripId: string;
  proposalIds: string[];
  documentIds: string[];
  includeItinerary: boolean;
  includeGuide: boolean;
  includePayments: boolean;
  at: string;
  coverImage?: string;
};
/** Stable fingerprint of exactly what a packet would contain (publication time excluded). */
export function packetFingerprint(p: ClientPacket): string {
  const {publishedAt: _p, revoked: _r, documents, ...rest} = p;
  const text = JSON.stringify({
    ...rest,
    documents: documents.map((d) => ({
      title: d.title,
      fileName: d.fileName,
      size: d.file.size,
      type: d.file.type,
    })),
  });
  let a = 0x811c9dc5,
    b = 0x01000193; // two FNV-1a style lanes, enough to detect any change after review
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619) >>> 0;
    b = Math.imul(b ^ c, 2246822519) >>> 0;
  }
  return (
    a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0') + text.length.toString(16)
  );
}
/**
 * Publish exactly what was reviewed. The preview and the published snapshot come from the same
 * projection; if any source changed after review, the fingerprint differs and publishing stops.
 */
export function createClientPacket(
  input: PacketInput & {approved: boolean; reviewedFingerprint: string},
): ClientPacket {
  if (!input.approved) throw Error('Explicit publication review is required.');
  const draft = previewClientPacket(input);
  if (packetFingerprint(draft) !== input.reviewedFingerprint)
    throw Error(
      'The travel file changed after review. Review the preview again before publishing.',
    );
  return {...draft, publishedAt: input.at};
}
/** The customer-facing projection used both for the preview and for publication. */
export function previewClientPacket(input: PacketInput): ClientPacket {
  const t = input.travel.trips.find((t) => t.id === input.tripId);
  if (!t || !Number.isFinite(Date.parse(input.at)))
    throw Error('Explicit publication review is required.');
  const ids = new Set(input.proposalIds),
    docs = new Set(input.documentIds);
  const proposals = input.proposals.filter(
    (p) => ids.has(p.id) && p.tripId === t.id && !p.supersededBy && p.status === 'approved',
  );
  if (
    proposals.length !== ids.size ||
    proposals.some((p) => p.validUntil && p.validUntil < input.at.slice(0, 10))
  )
    throw Error('Only current approved, unexpired quotes can be included.');
  if (
    proposals.length > 1 &&
    (!proposals[0].offerGroupId ||
      proposals.some((p) => p.offerGroupId !== proposals[0].offerGroupId))
  )
    throw Error('Select one quote or alternatives from one offer.');
  // Once an option of an offer is booked, the options not chosen are no longer published.
  const booked = proposals.filter(
    (p) =>
      p.offerGroupId &&
      input.travel.bookings.some((b) =>
        input.proposals.some((q) => q.id === b.proposalId && q.offerGroupId === p.offerGroupId),
      ),
  );
  if (booked.some((p) => !input.travel.bookings.some((b) => b.proposalId === p.id)))
    throw Error('This offer is already booked. Publish only the booked option.');
  const documents = input.documents.filter((d) => docs.has(d.id) && d.tripId === t.id);
  if (documents.length !== docs.size)
    throw Error('Selected document belongs to another travel file.');
  // Explicit allowlist. No contacts, internal notes, supplier contracts, references or commission fields.
  if (input.coverImage && !validCoverImage(input.coverImage))
    throw Error('Invalid local cover photograph.');
  return {
    ...(input.coverImage ? {coverImage: input.coverImage} : {}),
    tripId: t.id,
    destination: t.destination,
    start: t.start,
    end: t.end,
    revision:
      Math.max(0, ...input.existing.filter((p) => p.tripId === t.id).map((p) => p.revision)) + 1,
    publishedAt: '',
    revoked: false,
    proposal: proposals.map((p) => ({
      title: p.title,
      total: p.amountCents,
      revision: p.revision ?? 1,
      validUntil: p.validUntil ?? '',
      inclusions: p.inclusions ?? '',
      exclusions: p.exclusions ?? '',
      lines: (p.lines ?? []).map((l) => ({
        description: l.description,
        quantity: l.quantity,
        unitCents: l.unitCents,
      })),
    })),
    // Internal notes never leave the agency; cancelled services are left out; suggestions stay labelled.
    itinerary: input.includeItinerary
      ? input.travel.items
          .filter((i) => i.tripId === t.id)
          .sort(compareItems)
          .flatMap((i) => {
            const status = itemStatus(i, input.services);
            return status === 'cancelled'
              ? []
              : [
                  {
                    date: i.date,
                    title: i.title,
                    status,
                    ...(i.details
                      ? {
                          time: i.details.time,
                          location: i.details.location,
                          transport: i.details.transport,
                          notes: i.details.notes,
                        }
                      : {}),
                  },
                ];
          })
      : [],
    guide: input.includeGuide
      ? input.guide
          .filter((g) => g.tripId === t.id)
          .map(({kind, title, location, description, sourceUrl, checkedOn, verified}) => ({
            kind,
            title,
            location,
            description,
            sourceUrl,
            checkedOn,
            ...(verified === false ? {unverified: true as const} : {}),
          }))
      : [],
    payments: input.includePayments
      ? input.travel.bookings
          .filter((b) => b.tripId === t.id)
          .map((b) => ({title: b.title, total: b.total, paid: b.paid}))
      : [],
    documents: documents.map((d) => ({title: d.title, fileName: d.fileName, file: d.file})),
  };
}
export function replacePacket(rows: ClientPacket[], packet: ClientPacket) {
  return [...rows.filter((r) => r.tripId !== packet.tripId), packet];
}
export function revokePacket(rows: ClientPacket[], tripId: string) {
  return rows.map((r) => (r.tripId === tripId ? {...r, revoked: true} : r));
}
const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]!,
  );
const eur = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
export function packetHtml(p: ClientPacket) {
  if (p.revoked) throw Error('Publication revoked.');
  const lines = (r: ClientPacket['proposal'][number]) =>
    r.lines
      .map(
        (l) =>
          '<tr><td>' +
          esc(l.description) +
          '</td><td>' +
          esc(l.quantity) +
          '</td><td>' +
          esc(eur(l.quantity * l.unitCents)) +
          '</td></tr>',
      )
      .join('');
  const block = (heading: string, body: string) =>
    '<section><h2>' + esc(heading) + '</h2>' + body + '</section>';
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';img-src data:;base-uri \'none\';form-action \'none\'"><title>Atlas · ' +
    esc(p.destination) +
    '</title><style>body{margin:0;color:#17364b;background:#f2f6f7;font:15px/1.6 system-ui,sans-serif}main{max-width:820px;margin:auto;background:white;padding:36px 48px}header{background:#123a52;color:white;padding:36px;border-radius:12px}header small{color:#b4eee4;letter-spacing:2px}header img{display:block;width:100%;max-height:250px;object-fit:cover;border-radius:8px;margin-top:18px}h1{font-size:38px;line-height:1.15;margin:16px 0}h2{font-size:24px;color:#0b686e;border-bottom:1px solid #dfe9eb;padding-bottom:8px}article{border:1px solid #dfe9eb;padding:18px;border-radius:9px;margin:12px 0;break-inside:avoid}h3{margin:0 0 8px}table{width:100%;border-collapse:collapse}td,th{padding:9px;text-align:left;border-bottom:1px solid #dfe9eb}td:last-child,th:last-child{text-align:right}p{white-space:pre-wrap;overflow-wrap:anywhere}.total{font-size:24px;font-weight:bold}footer{margin-top:32px;border-top:1px solid #dfe9eb;color:#516471;padding-top:16px;font-size:12px}@media(max-width:600px){main{padding:16px}header{padding:20px}h1{font-size:28px}}@media print{body{background:white}main{padding:0}header{print-color-adjust:exact;-webkit-print-color-adjust:exact}section{break-inside:auto}article{break-inside:avoid}@page{margin:16mm;size:A4}}</style></head><body><main><header><small>ATLAS BY ALBERT · TRAVEL COLLECTION</small><h1>' +
    esc(p.destination) +
    '</h1><p>' +
    esc(p.start) +
    ' – ' +
    esc(p.end) +
    '</p><p>Personalized travel pack · Revision ' +
    esc(p.revision) +
    '</p>' +
    (p.coverImage && validCoverImage(p.coverImage)
      ? '<img alt="Selected travel photograph" src="' + esc(p.coverImage) + '">'
      : '') +
    '</header>' +
    (p.proposal.length
      ? block(
          p.proposal.length > 1 ? 'Your travel alternatives — choose one' : 'Your travel proposal',
          p.proposal
            .map(
              (q) =>
                '<article><h3>' +
                esc(q.title) +
                '</h3><p>Version ' +
                esc(q.revision) +
                (q.validUntil ? ' · Valid through ' + esc(q.validUntil) : '') +
                '</p>' +
                (q.lines.length
                  ? '<table><thead><tr><th>Service</th><th>Qty</th><th>Amount</th></tr></thead><tbody>' +
                    lines(q) +
                    '</tbody></table>'
                  : '') +
                '<p class="total">' +
                esc(eur(q.total)) +
                '</p><p>Includes: ' +
                esc(q.inclusions || 'Not specified') +
                '</p><p>Excludes: ' +
                esc(q.exclusions || 'Not specified') +
                '</p></article>',
            )
            .join(''),
        )
      : '') +
    (p.itinerary.length
      ? block(
          'Your itinerary',
          p.itinerary
            .map(
              (i) =>
                '<article><strong>' +
                esc(i.date) +
                (i.time ? ' · ' + esc(i.time) + ' local time' : '') +
                '</strong><p>' +
                esc(i.title.replace(/\s*\(planned\)$/i, '')) +
                ' · ' +
                esc(i.status === 'suggested' ? 'suggestion, not booked' : (i.status ?? 'planned')) +
                '</p>' +
                (i.location ? '<p>' + esc(i.location) + '</p>' : '') +
                (i.transport ? '<p>Transport: ' + esc(i.transport) + '</p>' : '') +
                (i.notes ? '<p>' + esc(i.notes) + '</p>' : '') +
                '</article>',
            )
            .join(''),
        )
      : '') +
    (p.guide.length
      ? block(
          'Your destination guide',
          p.guide
            .map(
              (g) =>
                '<article><small>' +
                esc(g.kind) +
                '</small><h3>' +
                esc(g.title) +
                '</h3><p>' +
                esc(g.location) +
                '</p><p>' +
                esc(g.description) +
                '</p><p>Source: ' +
                esc(g.sourceUrl || 'Not documented') +
                ' · Checked: ' +
                esc(g.checkedOn || 'Not recorded') +
                '</p>' +
                (g.unverified
                  ? '<p>General advice, not verified for this trip. Confirm locally before travel.</p>'
                  : '') +
                '</article>',
            )
            .join(''),
        )
      : '') +
    (p.payments.length
      ? block(
          'Booking balances',
          p.payments
            .map(
              (b) =>
                '<article><h3>' +
                esc(b.title) +
                '</h3><p>Total ' +
                esc(eur(b.total)) +
                ' · Paid ' +
                esc(eur(b.paid)) +
                ' · Outstanding ' +
                esc(eur(b.total - b.paid)) +
                '</p></article>',
            )
            .join(''),
        )
      : '') +
    (p.documents.length
      ? block(
          'Selected documents',
          p.documents
            .map(
              (d) => '<p>' + esc(d.title) + ' · ' + esc(d.fileName) + ' (separate attachment)</p>',
            )
            .join(''),
        )
      : '') +
    '<footer>Illustrative Atlas CRM demo. Prices subject to availability and terms. Not a confirmed booking, payment receipt or signed acceptance. Snapshot created ' +
    esc(p.publishedAt) +
    '. This saved copy cannot be revoked remotely.</footer></main></body></html>'
  );
}

export function validCoverImage(s: string) {
  return s.length <= 1500000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s);
}
