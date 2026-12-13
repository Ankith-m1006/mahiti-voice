import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from '../src/rules.js';
import { CASES } from '../public/shared/cases.js';
import {
  buildDraft, renderText, buildAppeal, renderAppealText, addDays, daysBetween, formatDate, editPoint,
} from '../public/shared/drafter.js';

const rules = loadRules();
const base = {
  question: 'My pension stopped', place: 'Hosakote taluk', period: 'since August 2026', name: 'Savitha', address: '3 Market Road, Hosakote', bpl: false, today: '2026-11-27',
};

test('every case has the same number of points in all three languages', () => {
  for (const [id, c] of Object.entries(CASES)) {
    assert.equal(c.points.kn.length, c.points.en.length, `${id} kn`);
    assert.equal(c.points.hi.length, c.points.en.length, `${id} hi`);
    assert.ok(c.points.en.length >= 3 && c.points.en.length <= 6, `${id} 3-6 points`);
  }
});

test('the Kannada and Hindi points are in their own script', () => {
  for (const [id, c] of Object.entries(CASES)) {
    for (const p of c.points.kn) assert.match(p, /[ಀ-೿]{4}/, `${id} kn`);
    for (const p of c.points.hi) assert.match(p, /[ऀ-ॿ]{4}/, `${id} hi`);
  }
});

test('draft takes fee, payment modes and deadlines from the rules file', () => {
  const d = buildDraft({ ...base, lang: 'kn' }, rules);
  assert.equal(d.caseId, 'pension');
  assert.deepEqual(d.langs, ['kn', 'en']);
  assert.equal(d.fee.amount, rules.karnataka.facts.ka_application_fee.value);
  assert.deepEqual(d.fee.modes, rules.karnataka.facts.ka_payment_modes_form_a.value);
  assert.equal(d.dueDate, '2026-12-27');
  assert.equal(d.appealBy, '2027-01-26');
  assert.equal(d.officeVerified, false);
  assert.ok(d.citations.length >= 6);
});

test('changing the rules file changes the draft (nothing is hard-coded)', () => {
  const changed = structuredClone(rules);
  changed.karnataka.facts.ka_application_fee.value = 99;
  changed.central.facts.reply_days.value = 7;
  const d = buildDraft({ ...base, lang: 'en' }, changed);
  assert.equal(d.fee.amount, 99);
  assert.equal(d.dueDate, '2026-12-04');
  assert.match(renderText(d, 'en'), /Rs 99/);
});

test('missing fee in the rules file says so instead of guessing', () => {
  const changed = structuredClone(rules);
  delete changed.karnataka.facts.ka_application_fee;
  const d = buildDraft({ ...base, lang: 'en' }, changed);
  assert.equal(d.fee.amount, null);
  assert.match(renderText(d, 'en'), /check with the office/);
});

test('plain text follows the Form-A order and includes the BPL line when asked', () => {
  const d = buildDraft({ ...base, lang: 'kn', bpl: true }, rules);
  const kn = renderText(d, 'kn');
  const en = renderText(d, 'en');
  assert.match(kn, /ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005/);
  assert.match(kn, /ಪ್ರಕರಣ 7\(5\)/);
  assert.match(en, /Section 7\(5\)/);
  const order = ['1. Full name', '2. Address', '3. Details of the information required', '4. Period', '5. Designation and address', '6. I belong'];
  let last = -1;
  for (const marker of order) {
    const at = en.indexOf(marker);
    assert.ok(at > last, `${marker} in order`);
    last = at;
  }
});

test('English user gets a single-language draft', () => {
  const d = buildDraft({ ...base, lang: 'en' }, rules);
  assert.deepEqual(d.langs, ['en']);
  assert.ok(!('kn' in d.office));
});

test('a voice edit keeps the user\'s words in both columns and marks the point', () => {
  const d = editPoint(buildDraft({ ...base, lang: 'kn' }, rules), 0, 'ನನ್ನ ಪಿಂಚಣಿ ಆದೇಶದ ಪ್ರತಿ');
  assert.equal(d.points[0].text.kn, 'ನನ್ನ ಪಿಂಚಣಿ ಆದೇಶದ ಪ್ರತಿ');
  assert.equal(d.points[0].text.en, 'ನನ್ನ ಪಿಂಚಣಿ ಆದೇಶದ ಪ್ರತಿ');
  assert.match(renderText(d, 'en'), /\(in the applicant's words\)/);
});

test('First Appeal: deemed refusal after 30 days, due 30 days after that', () => {
  const d = buildDraft({ ...base, lang: 'kn' }, rules);
  const a = buildAppeal(d, '2026-11-27');
  assert.equal(a.replyDue, '2026-12-27');
  assert.equal(a.appealBy, '2027-01-26');
  const kn = renderAppealText(a, 'kn');
  assert.match(kn, /ಪ್ರಥಮ ಮೇಲ್ಮನವಿ/);
  assert.match(kn, /ಪ್ರಕರಣ 7\(2\)/);
  assert.match(renderAppealText(a, 'en'), /Section 19\(1\)/);
  assert.match(a.body.en.to, /Public Information Officer\), Office of the Tahsildar/);
  assert.doesNotMatch(a.body.kn.to, /\), ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ,/);
});

test('date helpers', () => {
  assert.equal(addDays('2026-02-20', 30), '2026-03-22');
  assert.equal(daysBetween('2026-11-27', '2026-12-27'), 30);
  assert.equal(formatDate('2026-12-27', 'en'), '27 December 2026');
  assert.match(formatDate('2026-12-27', 'kn'), /ಡಿಸೆಂಬರ್/);
});

test('gram panchayat First Appeal goes to the EO, Taluk Panchayat, asks for free supply and points to the portal', () => {
  const d = buildDraft({ ...base, question: 'The road in our village is broken', place: 'Hosahalli village, Magadi taluk', lang: 'kn' }, rules);
  assert.equal(d.officeKey, 'gram_panchayat');
  const a = buildAppeal(d, '2026-11-01');
  assert.match(a.body.en.to, /Executive Officer, Taluk Panchayat/);
  assert.match(a.body.kn.to, /ಕಾರ್ಯನಿರ್ವಾಹಕ ಅಧಿಕಾರಿ, ತಾಲ್ಲೂಕು ಪಂಚಾಯಿತಿ/);
  assert.match(a.body.en.prayer, /free of cost, under Section 7\(6\)/);
  assert.doesNotMatch(a.body.en.prayer, /delay/);
  assert.doesNotMatch(a.body.kn.prayer, /ವಿಳಂಬ/);
  assert.match(a.body.en.portal, /rtionline\.karnataka\.gov\.in/);
  assert.match(a.body.en.second, /within 90 days/);
  assert.match(renderAppealText(a, 'kn'), /rtisecondappeal/);
});

test('the English column carries the user\'s words in English letters', async () => {
  const { renderText } = await import('../public/shared/drafter.js');
  const d = buildDraft({ ...base, question: 'ರಸ್ತೆ ದುರಸ್ತಿ ದಾಖಲೆ ಬೇಕು', place: 'ವಾರ್ಡ್ 14, ತುಮಕೂರು', period: 'ಮಾರ್ಚ್ 2026 ರಿಂದ', name: 'ಸಿದ್ದಮ್ಮ', address: 'ಗುಬ್ಬಿ ರಸ್ತೆ, ತುಮಕೂರು', lang: 'kn' }, rules);
  const en = renderText(d, 'en');
  assert.match(en, /Full name of applicant: Siddamma/);
  assert.match(en, /Place: Ward 14, Tumakuru/);
  assert.match(en, /Since March 2026/);
  assert.doesNotMatch(en, /[ಀ-೿]/);
  assert.match(renderText(d, 'kn'), /ಸಿದ್ದಮ್ಮ/);
});
