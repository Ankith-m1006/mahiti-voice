// Builds public/demo/sample-application.pdf: a made-up, government-style
// application form (clearly marked DEMO) with fill-in fields and the spots
// people get stuck on: signature, photo, thumb impression and date.
//   node scripts/make-sample-form.mjs
import PDFDocument from 'pdfkit';
import { createWriteStream } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const F = (f) => join(root, 'public', 'fonts', f);
const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: 'DEMO application form (Mahiti Voice)', Creator: 'Mahiti Voice' } });
doc.registerFont('lat', F('NotoSans.ttf'));
doc.registerFont('lat-b', F('NotoSans-Bold.ttf'));
doc.registerFont('kn', F('NotoSansKannada.ttf'));
doc.registerFont('kn-b', F('NotoSansKannada-Bold.ttf'));
doc.pipe(createWriteStream(join(root, 'public', 'demo', 'sample-application.pdf')));

const ink = '#1d1d1f';
doc.font('lat-b').fontSize(9).fillColor('#a33').text('DEMO FORM for the Mahiti Voice demo. Not a government form.', 48, 30);
doc.font('kn-b').fontSize(15).fillColor(ink).text('ಪ್ರಮಾಣ ಪತ್ರಕ್ಕಾಗಿ ಅರ್ಜಿ', 48, 52);
doc.font('lat-b').fontSize(13).text('Application for a Certificate (DEMO)', 48, 76);
doc.moveTo(48, 98).lineTo(547, 98).strokeColor('#999').stroke();

// Photo box, top right
doc.rect(437, 110, 110, 130).strokeColor('#555').lineWidth(1).stroke();
doc.font('kn').fontSize(9).fillColor(ink).text('ಭಾವಚಿತ್ರ', 447, 150, { width: 90, align: 'center' });
doc.font('lat').fontSize(8).text('Photo (passport size)', 447, 166, { width: 90, align: 'center' });

doc.font('lat').fontSize(10);
doc.initForm();
const rows = [
  ['applicant_name', 'ಅರ್ಜಿದಾರರ ಹೆಸರು', 'Name of applicant (in English)'],
  ['father_name', 'ತಂದೆ / ಪತಿಯ ಹೆಸರು', "Father's / Husband's name"],
  ['address', 'ವಿಳಾಸ', 'Address'],
  ['district', 'ಜಿಲ್ಲೆ', 'District'],
  ['taluk', 'ತಾಲ್ಲೂಕು', 'Taluk'],
  ['annual_income', 'ವಾರ್ಷಿಕ ಆದಾಯ (₹)', 'Annual family income (Rs)'],
];
let y = 116;
for (const [name, kn, en] of rows) {
  doc.font('kn').fontSize(9.5).fillColor(ink).text(kn, 48, y);
  doc.font('lat').fontSize(8.5).fillColor('#555').text(en, 48, y + 14);
  doc.formText(name, 210, y + 2, 210, 22, { borderColor: '#777', backgroundColor: '#f4f6ff' });
  y += 44;
}

// Declaration
y += 6;
doc.font('kn').fontSize(9.5).fillColor(ink).text('ಮೇಲಿನ ಮಾಹಿತಿ ಸರಿಯಾಗಿದೆ ಎಂದು ಘೋಷಿಸುತ್ತೇನೆ.', 48, y);
doc.font('lat').fontSize(8.5).fillColor('#555').text('I declare that the information above is true.', 48, y + 15);

// Date, signature, thumb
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

doc.font('lat').fontSize(8).fillColor('#a33').text('DEMO: made up for the Mahiti Voice demo; nothing here is a real government form.', 48, 790);
doc.end();
console.log('wrote public/demo/sample-application.pdf');
