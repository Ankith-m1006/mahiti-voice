import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { loadRules } from '../src/rules.js';
import { applicationPdf, appealPdf, runs } from '../src/pdf.js';
import { buildDraft, buildAppeal } from '../public/shared/drafter.js';
import { CASES } from '../public/shared/cases.js';

const rules = loadRules();
const answers = (lang, extra = {}) => ({
  lang, question: 'ನಮ್ಮ ವಾರ್ಡ್ ರಸ್ತೆ ಆರು ತಿಂಗಳಿಂದ ಸರಿ ಮಾಡಿಲ್ಲ', place: 'ವಾರ್ಡ್ 112, ಜಯನಗರ', period: 'ಮೇ 2026 ರಿಂದ',
  name: 'ರಮೇಶ್ ಕುಮಾರ್', address: '12ನೇ ಅಡ್ಡರಸ್ತೆ, ಜಯನಗರ, ಬೆಂಗಳೂರು 560011', bpl: false, today: '2026-11-27', ...extra,
});

function pageCount(buf) {
  return (buf.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
}

function fontNames(buf) {
  return [...new Set((buf.toString('latin1').match(/\/BaseFont \/[A-Z]{6}\+([A-Za-z-]+)/g) || []).map((s) => s.split('+')[1]))];
}

// Glyph streams are compressed; inflate them to check real text was drawn.
function textOps(buf) {
  const s = buf.toString('latin1');
  let count = 0;
  const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m;
  while ((m = re.exec(s))) {
    try {
      const out = inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1');
      count += (out.match(/\bTJ\b/g) || []).length;
    } catch { /* not a deflate stream (font file etc.) */ }
  }
  return count;
}

test('script runs split Kannada, Devanagari and Latin, keeping digits with their run', () => {
  assert.deepEqual(runs('ವಾರ್ಡ್ 112, Jayanagar').map((r) => r.script), ['kn', 'lat']);
  assert.deepEqual(runs('रु. 10').map((r) => r.script), ['hi']);
  assert.equal(runs('ಅ 1 b').length, 2);
});

test('Kannada + English application PDF embeds Kannada and Latin fonts and has text', async () => {
  const buf = await applicationPdf(buildDraft(answers('kn'), rules), rules);
  assert.equal(buf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(buf.length > 20000);
  assert.ok(pageCount(buf) >= 2, 'application + how-to-file page');
  const fonts = fontNames(buf);
  assert.ok(fonts.some((f) => /Kannada/.test(f)), `fonts: ${fonts}`);
  assert.ok(fonts.some((f) => /^NotoSans(-Bold)?$/.test(f)), `fonts: ${fonts}`);
  assert.ok(textOps(buf) > 50);
});

test('Hindi application PDF embeds the Devanagari font', async () => {
  const buf = await applicationPdf(buildDraft(answers('hi', { question: 'मेरी पेंशन बंद है', place: 'होसकोटे', name: 'सविता', address: 'होसकोटे' }), rules), rules);
  assert.ok(fontNames(buf).some((f) => /Devanagari/.test(f)));
});

test('every scripted case renders a PDF in every language', async () => {
  for (const id of Object.keys(CASES)) {
    for (const lang of ['kn', 'hi', 'en']) {
      const d = buildDraft({ ...answers(lang), caseId: id, officeText: 'Office of the Tahsildar' }, rules);
      const buf = await applicationPdf(d, rules);
      assert.equal(buf.subarray(0, 5).toString(), '%PDF-', `${id}/${lang}`);
    }
  }
});

test('a long draft flows onto extra pages instead of overflowing', async () => {
  const d = buildDraft(answers('kn'), rules);
  const long = { ...d, points: Array.from({ length: 18 }, () => d.points[0]) };
  const buf = await applicationPdf(long, rules);
  assert.ok(pageCount(buf) >= 3);
});

test('First Appeal PDF', async () => {
  const d = buildDraft(answers('kn'), rules);
  const buf = await appealPdf(buildAppeal(d, '2026-11-27'), rules);
  assert.equal(buf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(fontNames(buf).some((f) => /Kannada/.test(f)));
});
