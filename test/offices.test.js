import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from '../src/rules.js';
import { buildDraft, officeOptions } from '../public/shared/drafter.js';

const rules = loadRules();
const base = { question: 'The road in our ward is broken', period: '2026', name: 'Asha', address: 'Home', bpl: false, today: '2026-12-13' };
const draft = (place, lang = 'en') => buildDraft({ ...base, place, lang }, rules);

test('a Bengaluru ward goes to the Greater Bengaluru Authority corporation', () => {
  const d = draft('Ward 112, Jayanagar, Bengaluru');
  assert.equal(d.officeKey, 'city_corporation');
  assert.match(d.office.en, /Greater Bengaluru Authority/);
});

test('Mysuru, Tumakuru and Hubballi-Dharwad get their own city corporation, not Bengaluru', () => {
  for (const [place, name] of [['Ward 5, Mysuru', 'Mysuru'], ['ವಾರ್ಡ್ 14, ತುಮಕೂರು', 'Tumakuru'], ['Ward 30, Hubli', 'Hubballi-Dharwad']]) {
    const d = draft(place, 'kn');
    assert.equal(d.officeKey, 'town_corporation', place);
    assert.match(d.office.en, new RegExp(`${name} City Corporation`), place);
    assert.doesNotMatch(d.office.en, /Bengaluru/, place);
    assert.doesNotMatch(d.office.kn, /ಬೆಂಗಳೂರು/, place);
    assert.match(d.office.kn, /ಮಹಾನಗರ ಪಾಲಿಕೆ/, place);
  }
});

test('another town gets the generic municipal council wording with the spoken place', () => {
  const d = draft('Ward 3, Gubbi town');
  assert.equal(d.officeKey, 'urban_local_body');
  assert.match(d.office.en, /Municipal Council covering Ward 3, Gubbi town/);
});

test('a village road goes to the gram panchayat', () => {
  assert.deepEqual(officeOptions('road_repair', 'Hosahalli village, Magadi taluk'), ['gram_panchayat']);
  assert.equal(draft('Hosahalli village, Magadi taluk').officeKey, 'gram_panchayat');
});

test('four new cases: streetlight, water, garbage, drainage, with the right office', () => {
  const mk = (question, place) => buildDraft({ ...base, question, place, lang: 'kn' }, rules);
  const cases = [
    ['ನಮ್ಮ ಬೀದಿ ದೀಪ ಮೂರು ತಿಂಗಳಿಂದ ಉರಿಯುತ್ತಿಲ್ಲ', 'streetlight'],
    ['ಕುಡಿಯುವ ನೀರು ಬರುತ್ತಿಲ್ಲ', 'water_supply'],
    ['ಕಸ ತೆಗೆಯುತ್ತಿಲ್ಲ', 'garbage'],
    ['ಚರಂಡಿ ಕಟ್ಟಿಕೊಂಡಿದೆ', 'drainage'],
    ['Our street lights are not working', 'streetlight'],
    ['कचरा नहीं उठाया जाता', 'garbage'],
  ];
  for (const [q, id] of cases) assert.equal(mk(q, 'Ward 5, Mysuru').caseId, id, q);
  assert.equal(mk('ಕುಡಿಯುವ ನೀರು ಬರುತ್ತಿಲ್ಲ', 'Ward 112, Jayanagar, Bengaluru').officeKey, 'bwssb');
  assert.equal(mk('ಕುಡಿಯುವ ನೀರು ಬರುತ್ತಿಲ್ಲ', 'Ward 5, Mysuru').officeKey, 'town_corporation');
  assert.equal(mk('ಕುಡಿಯುವ ನೀರು ಬರುತ್ತಿಲ್ಲ', 'Hosahalli village, Gubbi taluk').officeKey, 'gram_panchayat');
  assert.equal(mk('ಚರಂಡಿ ಕಟ್ಟಿಕೊಂಡಿದೆ', 'Ward 5, Mysuru').points.length, 5);
  assert.match(mk('ಚರಂಡಿ ಕಟ್ಟಿಕೊಂಡಿದೆ', 'Ward 5, Mysuru').points[2].text.en, /measurement book/);
});
