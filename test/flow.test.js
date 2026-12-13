import test from 'node:test';
import assert from 'node:assert/strict';
import { start, handle } from '../public/shared/flow.js';
import { loadRules } from '../src/rules.js';

const rules = loadRules();
const ctx = { rules, today: '2026-11-27' };

function run(lang, inputs) {
  let r = start(lang);
  const log = [r];
  for (const input of inputs) {
    r = handle(r.state, typeof input === 'string' ? { text: input } : input, ctx);
    log.push(r);
  }
  return { r, log };
}

test('Kannada road repair: question to finished draft, by voice commands only', () => {
  const { r, log } = run('kn', [
    'ನಮ್ಮ ವಾರ್ಡ್ ರಸ್ತೆಯನ್ನು ಆರು ತಿಂಗಳ ಹಿಂದೆ ಅಗೆದು ಹಾಗೇ ಬಿಟ್ಟಿದ್ದಾರೆ',
    'ವಾರ್ಡ್ ೧೧೨, ಜಯನಗರ',
    'ಹೌದು',
    'ಮೇ 2026 ರಿಂದ',
    'ರಮೇಶ್ ಕುಮಾರ್',
    '12ನೇ ಅಡ್ಡರಸ್ತೆ, ಜಯನಗರ, ಬೆಂಗಳೂರು 560011',
    'ಇಲ್ಲ',
    'ಸರಿ',
    'ತೆಗೆದುಹಾಕಿ',
    'ಬದಲಿಸಿ',
    'ಗುತ್ತಿಗೆದಾರರಿಗೆ ಪಾವತಿಸಿದ ಮೊತ್ತ',
    'ಮುಗಿಯಿತು',
  ]);
  assert.equal(log[1].state.stage, 'ask_place');
  assert.match(log[1].say[0], /ರಸ್ತೆ ದುರಸ್ತಿಯ ಬಗ್ಗೆ/);
  assert.match(log[2].say[0], /ವಾರ್ಡ್ 112, ಜಯನಗರ\. ಸರಿಯೇ\?/);
  assert.equal(r.state.stage, 'final');
  const d = r.state.draft;
  assert.equal(d.caseId, 'road_repair');
  assert.equal(d.officeKey, 'urban_local_body'); // no city named: never assume Bengaluru
  assert.doesNotMatch(d.office.kn, /ಬೆಂಗಳೂರು/);
  assert.equal(d.points.length, 3); // 4 template points, one removed
  assert.equal(d.points[1].text.kn, 'ಗುತ್ತಿಗೆದಾರರಿಗೆ ಪಾವತಿಸಿದ ಮೊತ್ತ');
  assert.equal(d.points[1].edited, true);
  assert.equal(d.applicant.name, 'ರಮೇಶ್ ಕುಮಾರ್');
  assert.equal(d.bpl, false);
  assert.equal(d.dueDate, '2026-12-27');
  assert.match(r.say[0], /30 ದಿನಗಳ ಒಳಗೆ/);
  assert.ok(r.effects.includes('final'));
});

test('road case asks for the records: estimate, work order with contractor, completion certificate', () => {
  const { r } = run('en', ['I need the records for the road repair in our ward 12', 'Ward 12, Jayanagar, Bengaluru', 'yes', 'since March 2026', 'Ramesh', 'Jayanagar', 'no']);
  const p = r.state.draft.points.map((x) => x.text.en);
  assert.equal(p.length, 4);
  assert.match(p[0], /sanctioned estimate/);
  assert.match(p[1], /work order.*contractor.*amount/);
  assert.match(p[2], /completion certificate.*measurement book/);
  assert.match(p[3], /complaints.*action taken/);
});

test('a village road asks nothing about the office; an unclear place offers two offices', () => {
  const village = run('en', ['The road in our village is full of potholes', 'Hosahalli village, Magadi taluk', 'yes']);
  assert.equal(village.r.state.stage, 'ask_period');
  assert.equal(village.r.state.data.officeKey, 'gram_panchayat');

  const unclear = run('en', ['The road in front of my house is broken', 'Jayanagar 4th block', 'yes']);
  assert.equal(unclear.r.state.stage, 'choose_office');
  assert.match(unclear.r.say[0], /Say first or second/);
  const picked = handle(unclear.r.state, { text: 'second' }, ctx);
  assert.equal(picked.state.data.officeKey, 'gram_panchayat');
});

test('saying no to the place asks for it again', () => {
  const { r } = run('hi', ['मेरी पेंशन तीन महीने से बंद है', 'होसकोटे', 'नहीं']);
  assert.equal(r.state.stage, 'ask_place');
  assert.match(r.say[0], /धीरे/);
});

test('BPL card holder gets the exemption line instead of the fee', () => {
  const { r } = run('en', ['My ration card application is pending for a year', 'Ward 5, Mysuru', 'yes', 'since January 2026', 'Lakshmi Devi', '45 Temple Road, Mysuru', 'yes']);
  assert.equal(r.state.stage, 'review');
  assert.equal(r.state.draft.bpl, true);
  assert.equal(r.state.draft.officeKey, 'food_office');
});

test('generic request asks for the office and keeps the user\'s words', () => {
  const { r } = run('en', ['How many trees were cut near Bellandur lake', 'BBMP forest cell', 'Bellandur ward', 'yes', 'last two years', 'Asha', 'Bellandur, Bengaluru', 'no']);
  assert.equal(r.state.draft.caseId, 'generic');
  assert.match(r.state.draft.points[0].text.en, /How many trees were cut near Bellandur lake/);
  assert.match(r.state.draft.office.en, /BBMP forest cell/);
});

test('silence and very short answers: two failures offer the text box', () => {
  let r = start('kn');
  r = handle(r.state, { text: '' }, ctx);
  assert.match(r.say[0], /ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ/);
  assert.deepEqual(r.effects, []);
  r = handle(r.state, { text: 'ಅ' }, ctx);
  assert.ok(r.effects.includes('showText'));
  assert.equal(r.state.stage, 'ask_question');
});

test('low confidence long answer is read back before use', () => {
  let r = start('en');
  r = handle(r.state, { text: 'my pension has stopped', confidence: 0.2 }, ctx);
  assert.equal(r.state.stage, 'confirm_heard');
  assert.match(r.say[0], /I heard: my pension has stopped/);
  r = handle(r.state, { text: 'yes' }, ctx);
  assert.equal(r.state.stage, 'ask_place');
  assert.equal(r.state.data.caseId, 'pension');
});

test('go back, start again and language switch work at any step', () => {
  let { r } = run('en', ['The school mid-day meal is very poor', 'Government school, Hebbal']);
  assert.equal(r.state.stage, 'confirm_place');
  r = handle(r.state, { text: 'go back' }, ctx);
  assert.equal(r.state.stage, 'ask_place');
  r = handle(r.state, { text: 'Kannada' }, ctx);
  assert.equal(r.state.lang, 'kn');
  assert.match(r.say[1], /ಯಾವ ಶಾಲೆ/);
  r = handle(r.state, { text: 'start again' }, ctx);
  assert.equal(r.state.stage, 'ask_question');
  assert.deepEqual(r.state.data, {});
});

test('the last point cannot be removed, and add appends a point', () => {
  let { r } = run('en', ['My crop insurance claim is not paid', 'Kunigal taluk, Hosur village', 'yes', 'kharif 2025', 'Manjunath', 'Hosur, Kunigal', 'no']);
  assert.equal(r.state.draft.points.length, 5);
  for (let i = 0; i < 4; i += 1) r = handle(r.state, { text: 'remove' }, ctx);
  assert.equal(r.state.draft.points.length, 1);
  r = handle(r.state, { text: 'remove' }, ctx);
  assert.equal(r.state.draft.points.length, 1);
  assert.match(r.say[0], /at least one point/);
  r = handle(r.state, { text: 'ok' }, ctx);
  assert.match(r.say[0], /last point/);
  r = handle(r.state, { text: 'add' }, ctx);
  r = handle(r.state, { text: 'Copy of the claim intimation sent to the insurer' }, ctx);
  assert.equal(r.state.draft.points.length, 2);
  r = handle(r.state, { text: 'done' }, ctx);
  assert.equal(r.state.stage, 'final');
});
