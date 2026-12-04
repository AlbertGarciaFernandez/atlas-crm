import {inspectDocument} from './documents.ts';
import {needsReview, updateService, type Service} from './services.ts';
import type {Travel} from './travel.ts';
const norm = (s: string) => s.normalize('NFKC').trim().toLowerCase();
export function applyDocumentConfirmation(
  rows: Service[],
  travel: Travel,
  input: {text: string; serviceId: string; reviewed: boolean; reviewedAt: string},
) {
  if (input.reviewed !== true || !Number.isFinite(Date.parse(input.reviewedAt)))
    throw Error('Explicit confirmation review is required.');
  const s = rows.find((s) => s.id === input.serviceId),
    r = inspectDocument(input.text);
  // A confirmed service whose evidence was superseded can be reviewed again with a new document.
  if (
    !s ||
    !(s.status === 'reserved' || needsReview(s)) ||
    !s.bookingId ||
    !r.reference.value ||
    !r.title.value ||
    !r.date.value
  )
    throw Error(
      'Choose a reserved service with linked booking and unambiguous title, date and reference.',
    );
  if (norm(s.title) !== norm(r.title.value) || s.date !== r.date.value)
    throw Error('Reviewed document title or date does not match the selected service.');
  if (s.reference && s.reference !== r.reference.value)
    throw Error('Existing reference differs; review manually.');
  const b = travel.bookings.find((b) => b.id === s.bookingId && b.tripId === s.tripId);
  if (!b) throw Error('Service booking is missing.');
  if (
    r.supplier.issue === 'conflict' ||
    r.supplier.issue === 'invalid' ||
    (r.supplier.value && (!b.supplierName || norm(b.supplierName) !== norm(r.supplier.value)))
  )
    throw Error('Supplier evidence does not match the recorded booking.');
  const updated = updateService(rows, travel, s.id, {
    bookingId: s.bookingId,
    reference: r.reference.value,
    status: s.status === 'reserved' ? 'confirmed' : s.status,
    at: input.reviewedAt,
  });
  const lines = [
    ...r.title.evidence,
    ...r.date.evidence,
    ...r.reference.evidence,
    ...r.supplier.evidence,
  ].map((e) => ({line: e.line, excerpt: e.excerpt}));
  return updated.map((x) =>
    x.id === s.id
      ? {
          ...x,
          confirmationEvidence: {
            reviewedAt: input.reviewedAt,
            reference: r.reference.value!,
            lines,
          },
        }
      : x,
  );
}

/** Binds a review to one attachment version and one service: a change to either needs a new review. */
export const attachmentReviewKey = (input: {
  documentId: string;
  fingerprint: string;
  serviceId: string;
}) => [input.documentId, input.fingerprint, input.serviceId].join('|');

/**
 * Confirm a service from an attachment of the same trip. Attaching a file is not verification:
 * the person must review the extracted values for exactly this file version and service.
 * Only the literal evidence lines are stored, never the whole extracted text.
 */
export function applyAttachmentConfirmation(
  rows: Service[],
  travel: Travel,
  documents: {id: string; tripId: string}[],
  input: {
    documentId: string;
    fingerprint: string;
    serviceId: string;
    text: string;
    reviewed: boolean;
    reviewedKey: string;
    reviewedAt: string;
  },
) {
  const doc = documents.find((d) => d.id === input.documentId),
    s = rows.find((r) => r.id === input.serviceId);
  if (!doc) throw Error('Attachment not found.');
  if (!s || doc.tripId !== s.tripId) throw Error('This attachment belongs to another travel file.');
  if (!/^[0-9a-f]{64}$/.test(input.fingerprint)) throw Error('Attachment fingerprint missing.');
  if (input.reviewedKey !== attachmentReviewKey(input))
    throw Error('The attachment or service changed after review. Review again.');
  const updated = applyDocumentConfirmation(rows, travel, {
    text: input.text,
    serviceId: input.serviceId,
    reviewed: input.reviewed,
    reviewedAt: input.reviewedAt,
  });
  return updated.map((x) =>
    x.id === input.serviceId && x.confirmationEvidence
      ? {
          ...x,
          confirmationEvidence: {
            ...x.confirmationEvidence,
            source: {documentId: doc.id, fingerprint: input.fingerprint},
          },
        }
      : x,
  );
}
