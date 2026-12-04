import type {Travel} from './travel.ts';
export const documentKinds = [
  'quote',
  'confirmation',
  'voucher',
  'invoice',
  'guide',
  'other',
] as const;
export type TripDocument = {
  id: string;
  tripId: string;
  title: string;
  kind: (typeof documentKinds)[number];
  fileName: string;
  file: Blob;
  createdAt: string;
};
const MAX_FILE = 5 * 1024 * 1024,
  MAX_TOTAL = 30 * 1024 * 1024;
export async function inspectAttachment(file: Blob, name: string) {
  if (file.size < 1 || file.size > MAX_FILE) throw Error('Choose a nonempty file up to 5 MB.');
  const ext = name.split('.').at(-1)?.toLowerCase();
  if (ext === 'pdf') {
    const bytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    if (String.fromCharCode(...bytes) !== '%PDF-') throw Error('Invalid PDF signature.');
    return 'application/pdf';
  }
  if (ext === 'txt') {
    const bytes = await file.arrayBuffer();
    let value;
    try {
      value = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
    } catch {
      throw Error('Text file must be UTF-8.');
    }
    if (value.includes(String.fromCharCode(0))) throw Error('Invalid text file.');
    return 'text/plain';
  }
  throw Error('Only PDF and UTF-8 TXT attachments are supported.');
}
export function attachDocument(
  rows: TripDocument[],
  travel: Travel,
  input: TripDocument,
): TripDocument[] {
  const title = input.title.trim(),
    fileName = input.fileName.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 180);
  if (
    !input.id ||
    rows.some((r) => r.id === input.id) ||
    !travel.trips.some((t) => t.id === input.tripId) ||
    !title ||
    title.length > 180 ||
    !fileName ||
    !documentKinds.includes(input.kind) ||
    !Number.isFinite(Date.parse(input.createdAt))
  )
    throw Error('Invalid document details.');
  if (
    !(input.file instanceof Blob) ||
    !['application/pdf', 'text/plain'].includes(input.file.type) ||
    input.file.size < 1 ||
    input.file.size > MAX_FILE ||
    rows.reduce((n, r) => n + r.file.size, 0) + input.file.size > MAX_TOTAL
  )
    throw Error('Attachment limit exceeded or file type unsupported.');
  return [...rows, {...input, title, fileName}];
}
export function removeDocument(rows: TripDocument[], tripId: string, id: string) {
  if (!rows.some((r) => r.id === id && r.tripId === tripId))
    throw Error('Document not found in selected trip.');
  return rows.filter((r) => r.id !== id);
}
