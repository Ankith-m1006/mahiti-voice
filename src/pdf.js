// Builds the ready-to-file PDF: the application in the user's language and
// English side by side (English only if the user chose English), then a
// "how to file" page whose every line comes from the rules files.
// Kannada and Devanagari are shaped by fontkit (inside pdfkit) using the
// Noto Sans fonts in /fonts.

import PDFDocument from 'pdfkit';
import { join } from 'node:path';
import { rootDir } from './rules.js';
import {
  labels, feeLine, formatDate, appealLabels, factValue, said,
} from '../public/shared/drafter.js';

const FONT_DIR = join(rootDir, 'public', 'fonts');
const FONTS = {
  lat: 'NotoSans.ttf', 'lat-b': 'NotoSans-Bold.ttf',
  kn: 'NotoSansKannada.ttf', 'kn-b': 'NotoSansKannada-Bold.ttf',
  hi: 'NotoSansDevanagari.ttf', 'hi-b': 'NotoSansDevanagari-Bold.ttf',
};

const PAGE = { w: 595.28, h: 841.89, m: 48 };
const INK = '#1d1d1f';
const MUTED = '#6b6b70';
const RULE = '#d9d9de';

function scriptOf(ch) {
  const c = ch.codePointAt(0);
  if (c >= 0x0c80 && c <= 0x0cff) return 'kn';
  if (c >= 0x0900 && c <= 0x097f) return 'hi';
  if (/[\s\d.,:;()\-/?!'"%&+*=‌‍।॥]/.test(ch)) return null; // neutral
  return 'lat';
}

// Split text into runs that each use one font. Neutral characters
// (spaces, digits, punctuation) stay with the run they sit in.
export function runs(text, fallback = 'lat') {
  const out = [];
  let cur = null;
  for (const ch of String(text)) {
    const sc = scriptOf(ch) ?? cur?.script ?? fallback;
    if (!cur || cur.script !== sc) {
      cur = { script: sc, text: '' };
      out.push(cur);
    }
    cur.text += ch;
  }
  return out;
}

function write(doc, text, x, y, width, { bold = false, size = 10, color = INK, fallback = 'lat', align = 'left' } = {}) {
  const parts = runs(text || ' ', fallback);
  doc.fontSize(size).fillColor(color);
  parts.forEach((p, i) => {
    const font = bold ? `${p.script}-b` : p.script;
    const opts = { width, align, continued: i < parts.length - 1, lineGap: 2 };
    if (i === 0) doc.font(font).text(p.text, x, y, opts);
    else doc.font(font).text(p.text, opts);
  });
  return doc.y;
}

function measure(doc, text, width, { bold = false, size = 10, fallback = 'lat' } = {}) {
  // Rough height using the dominant script's font; good enough to decide
  // page breaks before a row is drawn.
  const parts = runs(text || ' ', fallback);
  const main = parts.reduce((a, b) => (b.text.length > a.text.length ? b : a), parts[0]);
  doc.font(bold ? `${main.script}-b` : main.script).fontSize(size);
  return doc.heightOfString(text || ' ', { width, lineGap: 2 }) + 2;
}

function newDoc(title) {
  const doc = new PDFDocument({ size: 'A4', margin: PAGE.m, info: { Title: title, Creator: 'Mahiti Voice' }, autoFirstPage: true, bufferPages: true });
  for (const [name, file] of Object.entries(FONTS)) doc.registerFont(name, join(FONT_DIR, file));
  return doc;
}

function toBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

// A two-column (or one-column) table writer with page breaks.
function table(doc, langs) {
  const inner = PAGE.w - PAGE.m * 2;
  const gap = 18;
  const colW = langs.length === 2 ? (inner - gap) / 2 : inner;
  const xs = langs.length === 2 ? [PAGE.m, PAGE.m + colW + gap] : [PAGE.m];
  const bottom = PAGE.h - PAGE.m - 28;
  let y = doc.y;

  return {
    get y() { return y; },
    set y(v) { y = v; },
    row(cells, opts = {}) {
      const h = Math.max(...cells.map((c, i) => measure(doc, c, colW, { ...opts, fallback: langs[i] === 'en' ? 'lat' : langs[i] })));
      if (y + h > bottom) {
        doc.addPage();
        y = PAGE.m;
      }
      let maxY = y;
      cells.forEach((c, i) => {
        const endY = write(doc, c, xs[i], y, colW, { ...opts, fallback: langs[i] === 'en' ? 'lat' : langs[i] });
        maxY = Math.max(maxY, endY);
      });
      y = maxY + (opts.after ?? 6);
      return y;
    },
    rule() {
      doc.moveTo(PAGE.m, y).lineTo(PAGE.w - PAGE.m, y).lineWidth(0.6).strokeColor(RULE).stroke();
      y += 8;
    },
    space(n) { y += n; },
  };
}

function footer(doc, text) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    const saved = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = PAGE.h - PAGE.m + 8;
    doc.font('lat').fontSize(7.5).fillColor(MUTED)
      .text(`${text}   Page ${i + 1} of ${range.count}`, PAGE.m, y, { width: PAGE.w - PAGE.m * 2, align: 'center', lineBreak: false });
    doc.page.margins.bottom = saved;
  }
}

function formName(rules) {
  const f = rules?.karnataka?.facts?.ka_application_form;
  if (!f || !f.verified) return null;
  return /Form-?\s?A/i.test(String(f.law || '')) ? 'Form-A' : null;
}

export async function applicationPdf(draft, rules) {
  const doc = newDoc('RTI application');
  const langs = draft.langs;
  const L = langs.map((l) => labels(l));
  const tb = table(doc, langs);
  const form = formName(rules);

  tb.row(L.map((x) => x.title), { bold: true, size: 12.5, after: 2 });
  if (form) tb.row(langs.map(() => `${form}, Karnataka Right to Information Rules, 2005`), { size: 8.5, color: MUTED, after: 4 });
  tb.space(4);
  tb.rule();

  tb.row(langs.map((l, i) => `${L[i].subject}: ${draft.subject[l] ?? draft.subject.en}`), { bold: true, size: 10.5, after: 6 });
  tb.rule();

  // Field order follows Karnataka Form-A.
  const field = (n, labelKey, key) => tb.row(langs.map((l, i) => `${n}. ${L[i][labelKey]}: ${said(draft, key, l) || '________________'}`), { size: 10 });
  field(1, 'name', 'name');
  field(2, 'address', 'address');
  tb.row(langs.map((l, i) => `3. ${L[i].info}:`), { bold: true, size: 10, after: 2 });
  tb.row(langs.map((l, i) => `    ${L[i].place}: ${said(draft, 'place', l) || '________________'}`), { size: 10, after: 3 });
  draft.points.forEach((p, k) => {
    tb.row(langs.map((l, i) => {
      const note = p.edited && l === 'en' && draft.lang !== 'en' ? ` ${L[i].asSpoken}` : '';
      return `    ${k + 1}) ${(p.text[l] ?? p.text.en)}${note}`;
    }), { size: 9.5, after: 3 });
  });
  field(4, 'period', 'period');
  tb.row(langs.map((l, i) => `5. ${L[i].pio}: ${draft.office[l] ?? draft.office.en}`), { size: 10 });
  tb.row(langs.map((l) => `6. ${feeLine(draft, l)}`), { size: 10, after: 8 });
  tb.row(langs.map((l, i) => `${L[i].citizen} ${L[i].delivery}`), { size: 10, after: 12 });
  tb.row(langs.map((l, i) => `${L[i].date}: ${formatDate(draft.createdOn, l)}`), { size: 10, after: 20 });
  tb.row(langs.map((l, i) => `${L[i].sign}: ______________________`), { size: 10, after: 4 });
  tb.row(langs.map((l) => said(draft, 'name', l) || ''), { size: 10 });

  // Page 2: filing notes, each from the rules files with its source.
  doc.addPage();
  howToFile(doc, draft, rules);

  footer(doc, 'Drafted with Mahiti Voice from the RTI Act 2005 and Karnataka RTI Rules. Check every line before filing.');
  return toBuffer(doc);
}

function howToFile(doc, draft, rules) {
  const tb = table(doc, ['en']);
  tb.row(['How to file this application (from the rules file)'], { bold: true, size: 12.5, after: 8 });
  const items = [];
  const add = (file, id, prefix = '') => {
    const f = rules?.[file]?.facts?.[id];
    if (!f) return;
    items.push({ text: `${prefix}${f.text_en}`, law: f.law, url: f.source_url, verified: f.verified });
  };
  add('karnataka', 'ka_application_fee');
  add('karnataka', 'ka_payment_modes_form_a');
  add('karnataka', 'ka_payment_modes');
  add('karnataka', 'ka_bpl_exemption');
  add('central', 'reply_days');
  add('central', 'life_liberty_hours');
  add('central', 'apio_extra_days');
  add('central', 'deemed_refusal');
  add('central', 'first_appeal_days');
  add('karnataka', 'ka_first_appeal_fee');
  add('central', 'second_appeal_days');
  add('karnataka', 'ka_online_portal');

  if (!draft.officeVerified) {
    tb.row(["Check the office first. The office in point 5 comes from Mahiti's table of Karnataka offices, which is not yet checked against an official list. Confirm the PIO's designation and address at the office or on its website before filing."], { bold: true, size: 10, after: 10 });
  }
  if (draft.dueDate) {
    tb.row([`If you file on ${formatDate(draft.createdOn, 'en')}, the reply is due by ${formatDate(draft.dueDate, 'en')} (${draft.replyDays ?? 30} days from receipt by the PIO). If no reply comes, the First Appeal can be filed until ${draft.appealBy ? formatDate(draft.appealBy, 'en') : 'the date in the rules'}. Keep a copy and the receipt.`], { size: 10, after: 10 });
  }
  items.forEach((it, i) => {
    tb.row([`${i + 1}. ${it.text}${it.verified ? '' : ' (not yet verified against an official source)'}`], { size: 9.5, after: 1 });
    tb.row([`${it.law || ''}  ${it.url || ''}`.trim()], { size: 7.5, color: MUTED, after: 6 });
  });
  const lang = draft.lang;
  if (lang !== 'en') {
    tb.space(6);
    tb.row([labels(lang).title], { size: 9, color: MUTED, fallback: lang });
  }
}

export async function appealPdf(appeal, rules) {
  const draft = appeal.draft;
  const doc = newDoc('RTI First Appeal');
  const langs = draft.langs;
  const L = langs.map((l) => labels(l));
  const B = langs.map((l) => appeal.body[l] ?? appeal.body.en);
  const tb = table(doc, langs);

  tb.row(B.map((b) => b.title), { bold: true, size: 12.5, after: 8 });
  tb.rule();
  tb.row(B.map((b) => b.to), { size: 10.5, after: 8 });
  tb.row(langs.map((l, i) => `${L[i].name}: ${said(draft, 'name', l) || '________________'}`), { size: 10 });
  tb.row(langs.map((l, i) => `${L[i].address}: ${said(draft, 'address', l) || '________________'}`), { size: 10, after: 8 });
  tb.row(B.map((b) => b.facts), { size: 10, after: 8 });
  tb.row(B.map((b) => b.sought), { bold: true, size: 10, after: 3 });
  draft.points.forEach((p, k) => tb.row(langs.map((l) => `    ${k + 1}) ${p.text[l] ?? p.text.en}`), { size: 10, after: 4 }));
  tb.space(4);
  tb.row(B.map((b) => b.prayer), { size: 10, after: 8 });
  tb.row(B.map((b) => b.attached), { size: 10, after: 18 });
  tb.row(langs.map((l, i) => `${L[i].date}: ______________`), { size: 10, after: 26 });
  tb.row(langs.map((l, i) => `${L[i].sign}: ______________________`), { size: 10, after: 12 });
  if (B[0].portal) tb.row(B.map((b) => b.portal), { size: 9, color: MUTED, after: 4 });
  if (B[0].second) tb.row(B.map((b) => b.second), { size: 9, color: MUTED, after: 4 });

  const fee = factValue(rules, 'karnataka', 'ka_first_appeal_fee');
  const days = factValue(rules, 'central', 'first_appeal_days');
  tb.space(14);
  tb.row([`Filing window: ${days ?? '?'} days from the date the reply was due (RTI Act s.19(1)). Appeal fee in Karnataka: ${fee ?? 'see rules file'}.`].concat(langs.length === 2 ? [''] : []), { size: 8, color: MUTED });

  footer(doc, 'Drafted with Mahiti Voice from the RTI Act 2005 and Karnataka RTI Rules. Check every line before filing.');
  return toBuffer(doc);
}
