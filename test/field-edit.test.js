import test from 'node:test';
import assert from 'node:assert/strict';
import { start, handle } from '../public/shared/flow.js';
import { loadRules } from '../src/rules.js';
import { spokenNumbers, wardDigits, parseFieldEdit } from '../public/shared/lexicon.js';

const rules = loadRules();
const ctx = { rules, today: '2026-12-13' };
function run(lang, inputs, from) {
  let r = from ?? start(lang);
  for (const t of inputs) r = handle(r.state, { text: t }, ctx);
  return r;
}
const toReview = () => run('kn', ['ನಮ್ಮ ವಾರ್ಡ್ 12 ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು ಬೇಕು', 'ವಾರ್ಡ್ ಹನ್ನೆರಡು, ತುಮಕೂರು', 'ಹೌದು', 'ಮಾರ್ಚ್ 2026 ರಿಂದ', 'ಸಿದ್ದಮ್ಮ', 'ಗುಬ್ಬಿ ರಸ್ತೆ, ತುಮಕೂರು', 'ಇಲ್ಲ', 'ಸರಿ']);

test('Kannada number words and digits are read as numbers', () => {
  assert.deepEqual(spokenNumbers('ವಾರ್ಡ್ ಹನ್ನೆರಡು ಅಲ್ಲ ಹದಿನಾಲ್ಕು'), [12, 14]);
  assert.deepEqual(spokenNumbers('ಇಪ್ಪತ್ತೊಂದು ಇಪ್ಪತ್ಮೂರು ನಲವತ್ತೈದು'), [21, 23, 45]);
  assert.deepEqual(spokenNumbers('ನೂರ ಹನ್ನೆರಡು'), [112]);
  assert.deepEqual(spokenNumbers('ward ೧೪ not twelve'), [14, 12]);
  assert.equal(wardDigits('ವಾರ್ಡ್ ಹನ್ನೆರಡು, ಜಯನಗರ'), 'ವಾರ್ಡ್ 12, ಜಯನಗರ');
  assert.equal(wardDigits('ವಾರ್ಡ್ ಹನ್ನೆರಡು ತುಮಕೂರು'), 'ವಾರ್ಡ್ 12 ತುಮಕೂರು'); // speech gives no comma
  assert.equal(wardDigits('ವಾರ್ಡ್ ನೂರ ಹನ್ನೆರಡು ಜಯನಗರ'), 'ವಾರ್ಡ್ 112 ಜಯನಗರ');
});

test('ward change mid-review keeps the points and the point being read', () => {
  const r0 = toReview();
  assert.equal(r0.state.data.place, 'ವಾರ್ಡ್ 12, ತುಮಕೂರು');
  assert.equal(r0.state.reviewIndex, 1);
  const pointsBefore = r0.state.draft.points;
  const r = handle(r0.state, { text: 'ವಾರ್ಡ್ 12 ಅಲ್ಲ, ವಾರ್ಡ್ 14' }, ctx);
  assert.equal(r.state.stage, 'review');
  assert.equal(r.state.reviewIndex, 1);
  assert.equal(r.state.data.place, 'ವಾರ್ಡ್ 14, ತುಮಕೂರು');
  assert.equal(r.state.draft.place, 'ವಾರ್ಡ್ 14, ತುಮಕೂರು');
  assert.match(r.state.draft.office.en, /Tumakuru City Corporation, Ward 14/);
  assert.match(r.state.draft.office.kn, /ತುಮಕೂರು ಮಹಾನಗರ ಪಾಲಿಕೆ, ವಾರ್ಡ್ 14/);
  assert.equal(r.state.draft.latin.place, 'Ward 14, Tumakuru');
  assert.deepEqual(r.state.draft.points, pointsBefore);
  assert.match(r.state.data.question, /ವಾರ್ಡ್ 14/);
  assert.ok(r.effects.includes('fieldChanged'));
  assert.deepEqual(r.change, { field: 'ward', from: '12', to: '14' });
  assert.equal(r.say[0], 'ಸರಿ, ವಾರ್ಡ್ 14 ಮಾಡಿದೆ.');
  assert.match(r.say[1], /ಅಂಶ 2/);
});

test('"ಸರಿ, ವಾರ್ಡ್ 14", "ward 14 not 12" and spoken numbers are edits, not OK', () => {
  for (const t of ['ಸರಿ, ವಾರ್ಡ್ 14', 'ward 14 not 12', 'ವಾರ್ಡ್ ಹದಿನಾಲ್ಕು']) {
    const r = handle(toReview().state, { text: t }, ctx);
    assert.equal(r.change?.to, '14', t);
    assert.equal(r.state.reviewIndex, 1, t);
  }
});

test('a change after final updates the PDF data and stays final', () => {
  let r = handle(toReview().state, { text: 'ಮುಗಿಯಿತು' }, ctx);
  assert.equal(r.state.stage, 'final');
  r = handle({ ...r.state, draft: { ...r.state.draft, id: 'x1' } }, { text: 'ವಾರ್ಡ್ 14' }, ctx);
  assert.equal(r.state.stage, 'final');
  assert.equal(r.state.draft.place, 'ವಾರ್ಡ್ 14, ತುಮಕೂರು');
  assert.equal(r.state.draft.id, 'x1');
  assert.equal(r.state.draft.createdOn, '2026-12-13');
});

test('other fields by voice: place, name (asked), period', () => {
  let r = handle(toReview().state, { text: 'change the place to Gubbi town' }, ctx);
  assert.equal(r.change.field, 'place');
  assert.equal(r.state.draft.place, 'Gubbi town');
  r = handle(toReview().state, { text: 'ಹೆಸರು ಬದಲಿಸಿ' }, ctx);
  assert.equal(r.state.reviewMode, 'field');
  assert.match(r.say[0], /ಹೊಸ ಹೆಸರು/);
  r = handle(r.state, { text: 'ಸಿದ್ದಮ್ಮ ಕೆ' }, ctx);
  assert.equal(r.state.draft.applicant.name, 'ಸಿದ್ದಮ್ಮ ಕೆ');
  assert.equal(r.state.reviewIndex, 1);
  assert.deepEqual(parseFieldEdit('period from March'), { field: 'period', value: 'March' });
  assert.equal(parseFieldEdit('ಹೆಸರು ರಮೇಶ್ ಅಲ್ಲ, ಸುರೇಶ್').value, 'ಸುರೇಶ್');
});

test('nonsense changes nothing; dictating a point is never read as a field edit', () => {
  const r0 = toReview();
  const r = handle(r0.state, { text: 'banana' }, ctx);
  assert.equal(r.state.draft.place, r0.state.draft.place);
  assert.ok(!r.effects.includes('fieldChanged'));
  let c = handle(r0.state, { text: 'ಬದಲಿಸಿ' }, ctx);
  c = handle(c.state, { text: 'ವಾರ್ಡ್ 14 ರಸ್ತೆಯ ಬಿಲ್ಲುಗಳ ಪ್ರತಿ' }, ctx);
  assert.equal(c.state.draft.place, 'ವಾರ್ಡ್ 12, ತುಮಕೂರು');
  assert.equal(c.state.draft.points[1].text.kn, 'ವಾರ್ಡ್ 14 ರಸ್ತೆಯ ಬಿಲ್ಲುಗಳ ಪ್ರತಿ');
});

test('speech-to-text phrasing with number words and no commas keeps the town', () => {
  let r = start('kn');
  for (const t of ['ನಮ್ಮ ವಾರ್ಡ್ ಹನ್ನೆರಡು ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು ಬೇಕು', 'ವಾರ್ಡ್ ಹನ್ನೆರಡು ತುಮಕೂರು', 'ಹೌದು', 'ಮಾರ್ಚ್ ಇಂದ', 'ಸಿದ್ದಮ್ಮ', 'ಗುಬ್ಬಿ ರಸ್ತೆ ತುಮಕೂರು', 'ಇಲ್ಲ', 'ಸರಿ', 'ಸರಿ ವಾರ್ಡ್ ಹನ್ನೆರಡು ಅಲ್ಲ ವಾರ್ಡ್ ಹದಿನಾಲ್ಕು']) r = handle(r.state, { text: t }, ctx);
  assert.equal(r.state.data.place, 'ವಾರ್ಡ್ 14 ತುಮಕೂರು');
  assert.equal(r.state.draft.officeKey, 'town_corporation');
  assert.deepEqual(r.change, { field: 'ward', from: '12', to: '14' });
});

test('two-word numbers and "ward number" phrasing', () => {
  assert.deepEqual(spokenNumbers('ward twenty four'), [24]);
  assert.deepEqual(spokenNumbers('ಇಪ್ಪತ್ತು ನಾಲ್ಕು'), [24]);
  assert.deepEqual(spokenNumbers('ವಾರ್ಡ್ 20 ಅಲ್ಲ 4'), [20, 4]); // digits are never merged
  assert.equal(wardDigits('ವಾರ್ಡ್ ನಂಬರ್ ಹನ್ನೆರಡು ತುಮಕೂರು'), 'ವಾರ್ಡ್ ನಂಬರ್ 12 ತುಮಕೂರು');
  let r = start('kn');
  for (const t of ['ನಮ್ಮ ವಾರ್ಡ್ ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು ಬೇಕು', 'ವಾರ್ಡ್ ನಂಬರ್ ಹನ್ನೆರಡು ತುಮಕೂರು', 'ಹೌದು', '2026', 'ಸಿದ್ದಮ್ಮ', 'ತುಮಕೂರು', 'ಇಲ್ಲ', 'ವಾರ್ಡ್ ನಂಬರ್ ಇಪ್ಪತ್ತು ನಾಲ್ಕು']) r = handle(r.state, { text: t }, ctx);
  assert.equal(r.state.data.place, 'ವಾರ್ಡ್ ನಂಬರ್ 24 ತುಮಕೂರು');
  assert.deepEqual(r.change, { field: 'ward', from: '12', to: '24' });
});
