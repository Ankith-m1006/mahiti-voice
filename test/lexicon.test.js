import test from 'node:test';
import assert from 'node:assert/strict';
import { normalise, isCommand, pickCommand, detectLanguageSwitch, placeKind } from '../public/shared/lexicon.js';
import { classify } from '../public/shared/drafter.js';

test('Kannada and Devanagari digits become 0-9', () => {
  assert.equal(normalise('ವಾರ್ಡ್ ೧೧೨'), 'ವಾರ್ಡ್ 112');
  assert.equal(normalise('वार्ड  १२'), 'वार्ड 12');
});

test('the five scripted cases are recognised in all three languages', () => {
  const cases = {
    road_repair: ['Our ward road was dug up six months ago and never fixed', 'ನಮ್ಮ ವಾರ್ಡ್ ರಸ್ತೆ ಆರು ತಿಂಗಳಿಂದ ಸರಿ ಮಾಡಿಲ್ಲ', 'हमारी सड़क छह महीने से टूटी है'],
    ration_card: ['My ration card has not come for a year', 'ನನ್ನ ಪಡಿತರ ಚೀಟಿ ಇನ್ನೂ ಬಂದಿಲ್ಲ', 'मेरा राशन कार्ड अभी तक नहीं बना'],
    pension: ['My mother\'s pension stopped three months ago', 'ನನ್ನ ಅಮ್ಮನ ಪಿಂಚಣಿ ನಿಂತುಹೋಗಿದೆ', 'मेरी पेंशन बंद हो गई है'],
    mid_day_meal: ['Where is the mid-day meal money of our school going', 'ಶಾಲೆಯ ಬಿಸಿಯೂಟ ಸರಿಯಾಗಿ ಕೊಡುತ್ತಿಲ್ಲ', 'स्कूल में मिड डे मील ठीक से नहीं मिलता'],
    crop_insurance: ['I did not get my crop insurance claim', 'ಬೆಳೆ ವಿಮೆ ಹಣ ಇನ್ನೂ ಬಂದಿಲ್ಲ', 'मेरा फसल बीमा का पैसा नहीं आया'],
  };
  for (const [id, sentences] of Object.entries(cases)) {
    for (const s of sentences) assert.equal(classify(s), id, s);
  }
});

test('code-mixed speech is understood', () => {
  assert.equal(classify('ward office-ge road repair bagge information beku'), 'road_repair');
  assert.equal(classify('nanna ration card status beku'), 'ration_card');
});

test('anything else is generic', () => {
  assert.equal(classify('How many trees were cut near the lake last year'), 'generic');
});

test('commands are short replies only', () => {
  assert.ok(isCommand('ಹೌದು', 'yes'));
  assert.ok(isCommand('हाँ जी', 'yes'));
  assert.ok(isCommand('Yes, correct.', 'yes'));
  assert.ok(isCommand('ಇಲ್ಲ', 'no'));
  assert.ok(!isCommand('the road near the bus stand is not sari at all since a long time', 'ok'));
  assert.equal(pickCommand('ಬದಲಿಸಿ', ['done', 'remove', 'change', 'add', 'ok']), 'change');
  assert.equal(pickCommand('ತೆಗೆದುಹಾಕಿ', ['done', 'remove', 'change', 'add', 'ok']), 'remove');
  assert.equal(pickCommand('ಮುಗಿಯಿತು', ['done', 'remove', 'change', 'add', 'ok']), 'done');
  assert.equal(pickCommand('हो गया', ['done', 'remove', 'change', 'add', 'ok']), 'done');
  assert.equal(pickCommand('ಸರಿ', ['done', 'remove', 'change', 'add', 'ok']), 'ok');
  assert.equal(pickCommand('ಎರಡನೆಯದು', ['second', 'first']), 'second');
  assert.equal(pickCommand('पहला', ['second', 'first']), 'first');
});

test('saying a language name switches language', () => {
  assert.equal(detectLanguageSwitch('Kannada'), 'kn');
  assert.equal(detectLanguageSwitch('ಹಿಂದಿ'), 'hi');
  assert.equal(detectLanguageSwitch('English please'), 'en');
  assert.equal(detectLanguageSwitch('I want the Kannada form of the order'), null);
});

test('place kind: Bengaluru ward is urban, village is rural', () => {
  assert.equal(placeKind('Ward 112, Jayanagar'), 'urban');
  assert.equal(placeKind('ವಾರ್ಡ್ 112, ಜಯನಗರ'), 'urban');
  assert.equal(placeKind('Hosahalli village, Magadi taluk'), 'rural');
  assert.equal(placeKind('ದೊಡ್ಡಬಳ್ಳಾಪುರ ತಾಲ್ಲೂಕು, ಮಾಕಳಿ ಗ್ರಾಮ'), 'rural');
  assert.equal(placeKind('Jayanagar'), null);
});

test('short Indic command words only match whole words', async () => {
  const { isCommand } = await import('../public/shared/lexicon.js');
  assert.ok(!isCommand('ಹೌದಾ ನೋಡಿ', 'no'));
  assert.ok(isCommand('ಹೌದಾ ನೋಡಿ', 'yes'));
  assert.ok(isCommand('ನೋ', 'no'));
  assert.ok(!isCommand('करना है', 'no'));
  assert.ok(isCommand('ना', 'no'));
  assert.ok(!isCommand('ರಸ್ತೆ ಹಾಳಾಗಿದೆ', 'yes'));
});

test('natural spoken answers: ಇದೆ for having a BPL card, ಅಷ್ಟೇ for done, ಬದಲಾವಣೆ for change', async () => {
  const { isCommand } = await import('../public/shared/lexicon.js');
  const { start, handle } = await import('../public/shared/flow.js');
  const { loadRules } = await import('../src/rules.js');
  assert.ok(isCommand('ಅಷ್ಟೇ', 'done'));
  assert.ok(isCommand('ಬದಲಾವಣೆ ಬೇಕು', 'change'));
  assert.ok(isCommand('ಹಾಂ', 'yes'));
  const ctx = { rules: loadRules(), today: '2026-12-13' };
  const go = (bplAnswer) => {
    let r = start('kn');
    for (const t of ['ನನ್ನ ಪಿಂಚಣಿ ನಿಂತಿದೆ', 'ಗುಬ್ಬಿ ತಾಲ್ಲೂಕು', 'ಹೌದು', '2026', 'ಸಿದ್ದಮ್ಮ', 'ಗುಬ್ಬಿ', bplAnswer]) r = handle(r.state, { text: t }, ctx);
    return r.state;
  };
  assert.equal(go('ಕಾರ್ಡ್ ಇದೆ').draft.bpl, true);
  assert.equal(go('ಇಲ್ಲ').draft.bpl, false);
  assert.equal(go('ಕಾರ್ಡ್ ಇಲ್ಲ').draft.bpl, false);
});

test('Ruko-style listening: unfinished turns and self-corrections', async () => {
  const { turnLooksIncomplete, selfCorrected } = await import('../public/shared/lexicon.js');
  assert.ok(turnLooksIncomplete('ನಮ್ಮ ವಾರ್ಡ್'));
  assert.ok(turnLooksIncomplete('ರಸ್ತೆ ಮತ್ತು'));
  assert.ok(turnLooksIncomplete('ward 12 not'));
  assert.ok(!turnLooksIncomplete('ನಮ್ಮ ವಾರ್ಡ್ 12 ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು ಬೇಕು'));
  assert.ok(!turnLooksIncomplete('ಹೌದು'));
  assert.equal(selfCorrected('ತುಮಕೂರು ಅಲ್ಲ, ಗುಬ್ಬಿ'), 'ಗುಬ್ಬಿ');
  assert.equal(selfCorrected('ರಮೇಶ್ ಅಲ್ಲ ಸುರೇಶ್'), 'ಸುರೇಶ್');
  assert.equal(selfCorrected('March nahi, April 2026'), 'April 2026');
  assert.equal(selfCorrected('ವಾರ್ಡ್ 12, ತುಮಕೂರು'), 'ವಾರ್ಡ್ 12, ತುಮಕೂರು');
  assert.equal(selfCorrected('Gubbi'), 'Gubbi');
});

test('"no" inside an address or place is never a correction', async () => {
  const { selfCorrected } = await import('../public/shared/lexicon.js');
  assert.equal(selfCorrected('Site no 4, Jayanagar'), 'Site no 4, Jayanagar');
});
