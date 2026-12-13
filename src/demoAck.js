// The DEMO acknowledgement slip a Seva Sindhu-style form gives after
// Submit: GSC number, service, name, and the box to sign and the photo to
// paste when collecting the certificate, so PDF Help has something real to
// explain. Clearly marked DEMO; not a government document.

import PDFDocument from 'pdfkit';
import { join } from 'node:path';
import { rootDir } from './rules.js';

export function ackPdf({ gsc = '', name = '', service = 'Income Certificate', applied = '', office = '' } = {}) {
  return new Promise((resolve, reject) => {
    const F = (f) => join(rootDir, 'public', 'fonts', f);
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `DEMO acknowledgement ${gsc}`, Creator: 'Mahiti Voice (demo)' } });
    const parts = [];
    doc.on('data', (b) => parts.push(b));
    doc.on('end', () => resolve(Buffer.concat(parts)));
    doc.on('error', reject);
    doc.registerFont('lat', F('NotoSans.ttf'));
    doc.registerFont('lat-b', F('NotoSans-Bold.ttf'));
    doc.registerFont('kn', F('NotoSansKannada.ttf'));
    doc.registerFont('kn-b', F('NotoSansKannada-Bold.ttf'));
    const ink = '#1d1d1f';
    doc.font('lat-b').fontSize(9).fillColor('#a33').text('DEMO acknowledgement for the Mahiti Voice demo. Not a government document.', 48, 30);
    doc.font('kn-b').fontSize(15).fillColor(ink).text('ಸ್ವೀಕೃತಿ ಪತ್ರ', 48, 52);
    doc.font('lat-b').fontSize(13).text(`Acknowledgement: ${service} (DEMO)`, 48, 76);
    doc.moveTo(48, 98).lineTo(547, 98).strokeColor('#999').stroke();

    doc.rect(437, 110, 110, 130).strokeColor('#555').lineWidth(1).stroke();
    doc.font('kn').fontSize(9).fillColor(ink).text('ಭಾವಚಿತ್ರ', 447, 150, { width: 90, align: 'center' });
    doc.font('lat').fontSize(8).text('Photo (passport size)', 447, 166, { width: 90, align: 'center' });

    const rows = [
      ['ಜಿಎಸ್‌ಸಿ ಸಂಖ್ಯೆ', 'GSC number', gsc],
      ['ಸೇವೆ', 'Service', service],
      ['ಅರ್ಜಿದಾರರ ಹೆಸರು', 'Name of applicant', name],
      ['ಅರ್ಜಿ ದಿನಾಂಕ', 'Date of application', applied],
      ['ಕಚೇರಿ', 'Office', office],
      ['ಸಕಾಲ ಕಾಲಮಿತಿ', 'Sakala time limit', '21 working days'],
    ];
    let y = 116;
    for (const [kn, en, v] of rows) {
      doc.font('kn').fontSize(9.5).fillColor(ink).text(kn, 48, y);
      doc.font('lat').fontSize(8.5).fillColor('#555').text(en, 48, y + 14);
      doc.font('lat-b').fontSize(10.5).fillColor(ink).text(String(v || '-'), 210, y + 4, { width: 220 });
      y += 40;
    }
    y += 6;
    doc.font('kn').fontSize(9.5).fillColor(ink).text('ಪ್ರಮಾಣ ಪತ್ರ ಪಡೆಯುವಾಗ ಕೆಳಗೆ ಸಹಿ ಮಾಡಿ, ಭಾವಚಿತ್ರ ಅಂಟಿಸಿ.', 48, y);
    doc.font('lat').fontSize(8.5).fillColor('#555').text('When you collect the certificate, sign below and paste your photo.', 48, y + 15);

    y += 52;
    doc.font('kn').fontSize(9.5).fillColor(ink).text('ದಿನಾಂಕ', 48, y, { continued: true }).font('lat').text(' / Date:');
    doc.font('lat').fontSize(10).text('______________', 130, y);
    doc.font('kn').fontSize(9.5).text('ಸ್ಥಳ', 48, y + 28, { continued: true }).font('lat').text(' / Place:');
    doc.font('lat').fontSize(10).text('______________', 130, y + 28);
    doc.rect(300, y - 6, 140, 56).strokeColor('#555').stroke();
    doc.font('kn').fontSize(9).text('ಅರ್ಜಿದಾರರ ಸಹಿ', 300, y + 54, { width: 140, align: 'center' });
    doc.font('lat').fontSize(8).text("Applicant's signature", 300, y + 68, { width: 140, align: 'center' });
    doc.rect(457, y - 6, 90, 56).strokeColor('#555').stroke();
    doc.font('kn').fontSize(9).text('ಎಡ ಹೆಬ್ಬೆರಳಿನ ಗುರುತು', 452, y + 54, { width: 100, align: 'center' });
    doc.font('lat').fontSize(8).text('Left thumb impression', 452, y + 68, { width: 100, align: 'center' });
    doc.font('lat').fontSize(8).fillColor('#a33').text('DEMO: made up for the Mahiti Voice demo; nothing here is a real government document.', 48, 790);
    doc.end();
  });
}
