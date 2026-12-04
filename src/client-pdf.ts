import {PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage} from 'pdf-lib';
import {validCoverImage, type ClientPacket} from './client-experience.ts';
const W = 595.28,
  H = 841.89,
  M = 44;
const navy = rgb(0.07, 0.2, 0.3),
  teal = rgb(0.03, 0.44, 0.47),
  muted = rgb(0.3, 0.39, 0.45),
  line = rgb(0.86, 0.9, 0.92);
const money = (n: number) =>
  new Intl.NumberFormat('en-IE', {style: 'currency', currency: 'EUR'}).format(n / 100);
function wrap(text: string, font: PDFFont, size: number, width: number) {
  const result: string[] = [];
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    let current = '';
    for (const word of raw.split(/\s+/)) {
      const candidate = current ? current + ' ' + word : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) {
        current = candidate;
        continue;
      }
      if (current) {
        result.push(current);
        current = '';
      }
      for (const ch of word) {
        if (current && font.widthOfTextAtSize(current + ch, size) > width) {
          result.push(current);
          current = '';
        }
        current += ch;
      }
    }
    result.push(current);
  }
  return result;
}
export async function buildClientPdf(p: ClientPacket) {
  if (p.revoked) throw Error('Publication revoked.');
  const pdf = await PDFDocument.create();
  pdf.setTitle('Atlas travel pack · ' + p.destination);
  pdf.setAuthor('Atlas by Albert');
  pdf.setSubject('Illustrative travel proposal / guide');
  const regular = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = pdf.addPage([W, H]),
    y = H - M;
  const next = () => {
    page = pdf.addPage([W, H]);
    page.drawText('ATLAS BY ALBERT  /  TRAVEL COLLECTION', {
      x: M,
      y: H - 31,
      size: 9,
      font: bold,
      color: teal,
    });
    y = H - 62;
  };
  const room = (height: number) => {
    if (y - height < 64) next();
  };
  function paragraph(
    text: string,
    {
      size = 11,
      font = regular,
      color = navy,
      gap = 8,
    }: {size?: number; font?: PDFFont; color?: typeof navy; gap?: number} = {},
  ) {
    let lines: string[];
    try {
      lines = wrap(text, font, size, W - 2 * M);
      for (const l of lines) font.encodeText(l);
    } catch {
      throw Error(
        'PDF standard fonts cannot encode part of this text. Download the HTML and use browser Print to PDF for full Unicode support.',
      );
    }
    const leading = size * 1.4;
    for (const l of lines) {
      room(leading);
      page.drawText(l, {x: M, y: y - size, size, font, color});
      y -= leading;
    }
    y -= gap;
  }
  const heading = (t: string) => {
    room(62);
    y -= 12;
    paragraph(t, {size: 19, font: bold, color: teal, gap: 9});
    page.drawLine({start: {x: M, y: y + 3}, end: {x: W - M, y: y + 3}, thickness: 1, color: line});
    y -= 10;
  };
  page.drawRectangle({x: 0, y: H - 14, width: W, height: 14, color: teal});
  paragraph('ATLAS BY ALBERT  /  TRAVEL COLLECTION', {size: 10, font: bold, color: teal, gap: 18});
  paragraph(p.destination, {size: 32, font: bold, gap: 6});
  paragraph(p.start + ' - ' + p.end, {size: 14, color: muted});
  paragraph('Personalized travel pack  |  Revision ' + p.revision, {
    size: 10,
    color: muted,
    gap: 15,
  });
  if (p.coverImage && validCoverImage(p.coverImage)) {
    const image = await pdf.embedJpg(p.coverImage);
    const scale = Math.min((W - 2 * M) / image.width, 205 / image.height),
      width = image.width * scale,
      height = image.height * scale;
    room(height + 12);
    page.drawImage(image, {x: M, y: y - height, width, height});
    y -= height + 14;
  }
  if (p.proposal.length) {
    heading(
      p.proposal.length > 1 ? 'Your travel alternatives - choose one' : 'Your travel proposal',
    );
    for (const q of p.proposal) {
      room(85);
      paragraph(q.title, {size: 15, font: bold});
      paragraph(
        'Version ' + q.revision + (q.validUntil ? ' | Valid through ' + q.validUntil : ''),
        {size: 10, color: muted},
      );
      for (const l of q.lines)
        paragraph(l.quantity + ' x ' + l.description + '  |  ' + money(l.quantity * l.unitCents), {
          gap: 4,
        });
      paragraph('Total ' + money(q.total), {size: 18, font: bold, color: teal});
      paragraph('Includes: ' + (q.inclusions || 'Not specified'));
      paragraph('Excludes: ' + (q.exclusions || 'Not specified'));
    }
  }
  if (p.itinerary.length) {
    heading('Your itinerary');
    for (const i of p.itinerary) {
      room(38);
      paragraph(i.date + (i.time ? ' | ' + i.time + ' local time' : ''), {
        size: 10,
        font: bold,
        color: teal,
        gap: 3,
      });
      paragraph(
        i.title.replace(/\s*\(planned\)$/i, '') +
          ' (' +
          (i.status === 'suggested' ? 'suggestion, not booked' : (i.status ?? 'planned')) +
          ')',
      );
      if (i.location) paragraph(i.location);
      if (i.transport) paragraph('Transport: ' + i.transport);
      if (i.notes) paragraph(i.notes);
    }
  }
  if (p.guide.length) {
    heading('Your destination guide');
    for (const g of p.guide) {
      room(65);
      paragraph(g.title, {size: 14, font: bold});
      paragraph(g.kind + (g.location ? ' | ' + g.location : ''), {size: 10, color: muted});
      paragraph(g.description);
      paragraph(
        'Source: ' +
          (g.sourceUrl || 'Not documented') +
          ' | Checked: ' +
          (g.checkedOn || 'Not recorded'),
        {size: 9, color: muted},
      );
      if (g.unverified)
        paragraph('General advice, not verified for this trip. Confirm locally before travel.', {
          size: 9,
          color: muted,
        });
    }
  }
  if (p.payments.length) {
    heading('Booking balances');
    for (const b of p.payments) {
      room(50);
      paragraph(b.title, {font: bold});
      paragraph(
        'Total ' +
          money(b.total) +
          ' | Paid ' +
          money(b.paid) +
          ' | Outstanding ' +
          money(b.total - b.paid),
      );
    }
  }
  if (p.documents.length) {
    heading('Selected documents');
    for (const d of p.documents) paragraph(d.title + ' | ' + d.fileName + ' (separate attachment)');
  }
  heading('Important information');
  paragraph(
    'Illustrative Atlas CRM demo. Prices subject to availability and terms. Not a confirmed booking, payment receipt or signed acceptance. Downloaded copies cannot be revoked remotely.',
    {size: 10, color: muted},
  );
  paragraph('Snapshot created ' + p.publishedAt, {size: 9, color: muted});
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawLine({start: {x: M, y: 48}, end: {x: W - M, y: 48}, color: line, thickness: 1});
    p.drawText('ATLAS  /  PRIVATE LOCAL DEMO', {x: M, y: 31, size: 8, font: regular, color: muted});
    p.drawText(String(i + 1) + ' / ' + pages.length, {
      x: W - M - 34,
      y: 31,
      size: 8,
      font: regular,
      color: muted,
    });
  });
  return pdf.save();
}
