import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { findSpots, kindOf, profileKeyOf } from '../public/pdf/spots.js';

async function readPdf(path) {
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(path)), verbosity: 0 }).promise;
  const widgets = []; const items = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const pg = await pdf.getPage(n);
    for (const a of await pg.getAnnotations()) if (a.subtype === 'Widget' && a.fieldName) widgets.push({ name: a.fieldName, rect: a.rect, page: n });
    for (const it of (await pg.getTextContent()).items) if (it.str?.trim()) items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: it.height, page: n });
  }
  return { widgets, items };
}

test('kinds of spots in Kannada, English and Hindi', () => {
  assert.equal(kindOf("Applicant's signature"), 'signature');
  assert.equal(kindOf('ಅರ್ಜಿದಾರರ ಸಹಿ'), 'signature');
  assert.equal(kindOf('Photo (passport size)'), 'photo');
  assert.equal(kindOf('Left thumb impression'), 'thumb');
  assert.equal(kindOf('Date:'), 'date');
  assert.equal(kindOf('Name of applicant'), null);
  assert.equal(profileKeyOf('Name of applicant (in English)'), 'name');
  assert.equal(profileKeyOf("Father's / Husband's name"), null);
});

test('the DEMO sample form: 6 fields, photo, signature, thumb, date and place, in reading order', async () => {
  const spots = findSpots(await readPdf(new URL('../public/demo/sample-application.pdf', import.meta.url)));
  const kinds = spots.map((s) => s.kind);
  assert.equal(spots.filter((s) => s.fieldName).length, 6);
  for (const k of ['photo', 'signature', 'thumb', 'date', 'place']) assert.equal(kinds.filter((x) => x === k).length, 1, k);
  assert.equal(spots.find((s) => s.fieldName === 'applicant_name').profileKey, 'name');
  assert.equal(spots.find((s) => s.fieldName === 'father_name').profileKey, null);
  // the name field comes before the signature
  assert.ok(spots.findIndex((s) => s.fieldName === 'applicant_name') < spots.findIndex((s) => s.kind === 'signature'));
});

test("Mahiti's own RTI PDF: signature and date are found", async () => {
  const { applicationPdf } = await import('../src/pdf.js');
  const { buildDraft } = await import('../public/shared/drafter.js');
  const { loadRules } = await import('../src/rules.js');
  const d = buildDraft({ lang: 'kn', question: 'ರಸ್ತೆ ದುರಸ್ತಿ ದಾಖಲೆ', place: 'ವಾರ್ಡ್ 14, ತುಮಕೂರು', period: '2026', name: 'ಸಿದ್ದಮ್ಮ', address: 'ಗುಬ್ಬಿ', bpl: false, today: '2026-12-13' }, loadRules());
  const buf = await applicationPdf(d, loadRules());
  const pdf = await getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
  const items = [];
  const pg = await pdf.getPage(1);
  for (const it of (await pg.getTextContent()).items) if (it.str?.trim()) items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: it.height, page: 1 });
  const kinds = findSpots({ items }).map((s) => s.kind);
  assert.ok(kinds.includes('signature'));
  assert.ok(kinds.includes('date'));
});
