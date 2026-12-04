// DEMO-04 · the demo confirmation is a valid digital PDF stored as a real attachment, and confirms the
// service only through the reviewed-document command (positive and negative evidence).
import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {syntheticPdf} from '../src/synthetic-pdf.ts';
import {generateScenario} from '../src/scenarios.ts';
import {inspectAttachment} from '../src/trip-documents.ts';
import {applyDocumentConfirmation} from '../src/document-confirmation.ts';
import {inspectDocument} from '../src/documents.ts';

async function pdfText(bytes) {
  const loading = getDocument({data: new Uint8Array(bytes), disableFontFace: true});
  const doc = await loading.promise;
  const page = await doc.getPage(1);
  const lines = [];
  let line = '',
    lastY = null;
  for (const item of (await page.getTextContent()).items) {
    const y = item.transform[5];
    if (lastY !== null && Math.abs(y - lastY) > 2 && line.trim()) {
      lines.push(line.trim());
      line = '';
    }
    line += item.str;
    lastY = y;
  }
  if (line.trim()) lines.push(line.trim());
  await loading.destroy();
  return lines.join('\n');
}
const scenario = (referenceDate) => generateScenario('full', {referenceDate}).snapshot;
const attachmentOf = (s) => s.tripDocuments.find((d) => d.kind === 'confirmation');

test('the writer makes a valid, deterministic PDF and refuses unsafe input', async () => {
  const bytes = syntheticPdf({
    title: 'Example (demo)',
    lines: ['Service: A \\ (b)', 'Date: 2027-01-02'],
  });
  assert.deepEqual(
    bytes,
    syntheticPdf({title: 'Example (demo)', lines: ['Service: A \\ (b)', 'Date: 2027-01-02']}),
  );
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 1);
  assert.equal(pdf.getTitle(), 'Example (demo)');
  assert.equal(await pdfText(bytes), 'Example (demo)\nService: A \\ (b)\nDate: 2027-01-02');
  assert.throws(() => syntheticPdf({title: 'Café', lines: ['x']}), /ASCII/);
  assert.throws(() => syntheticPdf({title: 'x', lines: []}), /lines/);
  assert.throws(() => syntheticPdf({title: 'x', lines: ['a'.repeat(91)]}), /90/);
  assert.throws(() => syntheticPdf({title: 'x', lines: Array(41).fill('a')}), /lines/);
});

test('Full stores the confirmation as a real PDF attachment on the Seville trip, not yet applied', async () => {
  const s = scenario('2026-12-04'),
    doc = attachmentOf(s),
    trip = s.travel.trips.find((t) => t.id === doc.tripId);
  assert.equal(trip.destination, 'Seville and Granada');
  assert.equal(doc.fileName, 'seville-hotel-confirmation-demo.pdf');
  assert.equal(await inspectAttachment(doc.file, doc.fileName), 'application/pdf');
  assert.ok(doc.file.size > 500 && doc.file.size < 5 * 1024 * 1024);
  const service = s.services.find((x) => x.title === 'Hotel in Seville');
  assert.equal(service.status, 'reserved');
  assert.equal(service.confirmationEvidence, undefined);
  const counts = generateScenario('full', {referenceDate: '2026-12-04'}).counts;
  assert.equal(counts.attachments, 1);
  assert.equal(counts.attachmentBytes, doc.file.size);
});

test('the extracted text matches the service across reference dates and confirms it only after review', async () => {
  for (const r of ['2026-12-04', '2027-02-26']) {
    const s = scenario(r),
      doc = attachmentOf(s),
      text = await pdfText(await doc.file.arrayBuffer()),
      service = s.services.find((x) => x.title === 'Hotel in Seville');
    assert.match(text, /Synthetic document for the Atlas demo/);
    const found = inspectDocument(text);
    assert.equal(found.title.value, 'Hotel in Seville');
    assert.equal(found.date.value, service.date);
    assert.equal(found.reference.value, 'DEMO-SEV-4821');
    assert.equal(found.supplier.value, 'Example Tour Operator (fictional)');
    const input = {text, serviceId: service.id, reviewed: true, reviewedAt: `${r}T12:00:00Z`};
    assert.throws(
      () => applyDocumentConfirmation(s.services, s.travel, {...input, reviewed: false}),
      /review/,
    );
    const confirmed = applyDocumentConfirmation(s.services, s.travel, input).find(
      (x) => x.id === service.id,
    );
    assert.equal(confirmed.status, 'confirmed');
    assert.equal(confirmed.reference, 'DEMO-SEV-4821');
    // Negative evidence: the same file does not confirm another service, nor a shifted date.
    const other = s.services.find((x) => x.status === 'reserved' && x.id !== service.id);
    assert.throws(
      () => applyDocumentConfirmation(s.services, s.travel, {...input, serviceId: other.id}),
      /match|Choose/,
    );
    const shifted = text.replace(`Date: ${service.date}`, 'Date: 2030-01-01');
    assert.throws(
      () => applyDocumentConfirmation(s.services, s.travel, {...input, text: shifted}),
      /match/,
    );
  }
});
