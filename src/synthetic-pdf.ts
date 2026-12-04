// DEMO-04 · A small, valid, digital PDF written synchronously so scenarios stay pure and deterministic:
// one A4 page, standard Helvetica (no embedded font), one text object per line so the text is selectable
// and PDF.js reads it line by line. No dates or IDs inside the file: the same input gives the same bytes.
// Printable ASCII only, so the content is exactly what the demo shows and nothing else.
const printable = /^[\x20-\x7e]*$/;
const esc = (s: string) => s.replace(/[\\()]/g, (c) => '\\' + c);

export const SYNTHETIC_PDF_MAX_LINES = 40;

export function syntheticPdf({
  title,
  lines,
}: {
  title: string;
  lines: string[];
}): Uint8Array<ArrayBuffer> {
  if (!title || title.length > 120 || !printable.test(title))
    throw Error('PDF title must be 1–120 printable ASCII characters.');
  if (!lines.length || lines.length > SYNTHETIC_PDF_MAX_LINES)
    throw Error(`A synthetic PDF holds 1–${SYNTHETIC_PDF_MAX_LINES} lines.`);
  if (lines.some((l) => l.length > 90 || !printable.test(l)))
    throw Error('Each PDF line must be up to 90 printable ASCII characters.');
  const text = [
    `BT /F2 16 Tf 50 790 Td (${esc(title)}) Tj ET`,
    ...lines.map((l, i) => `BT /F1 11 Tf 50 ${756 - i * 18} Td (${esc(l)}) Tj ET`),
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    `<< /Title (${esc(title)}) /Producer (Atlas demo generator, synthetic data) >>`,
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out); // ASCII only, so string offsets are byte offsets.
}
