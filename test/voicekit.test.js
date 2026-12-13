import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  nameCandidates, spellingVariants, pickNumber, spokenDigits, groupDigits, verhoeffValid, verhoeffDigit, checkNumber,
  spokenIfsc, ifscValid, knNumber, spokenDate, showDate,
} from '../public/profile/voicekit.js';

test('name spellings: three choices in both scripts, recogniser alternatives first', () => {
  const c = nameCandidates(['ಅಂಕಿತ್']);
  assert.equal(c.length, 3);
  assert.deepEqual(c.map((x) => x.en), ['Ankit', 'Ankith', 'Ankita']);
  assert.deepEqual(c.map((x) => x.kn), ['ಅಂಕಿತ್', 'ಅಂಕಿತ್', 'ಅಂಕಿತಾ']);
  const d = nameCandidates(['ಅಂಕಿತ್', 'ಅಂಕಿತಾ']);
  assert.deepEqual(d.map((x) => `${x.kn} ${x.en}`), ['ಅಂಕಿತ್ Ankit', 'ಅಂಕಿತಾ Ankita', 'ಅಂಕಿತ್ Ankith']);
  const m = nameCandidates(['ಅಂಕಿತ್'], [{ kn: 'ಅಂಕಿತ್', en: 'Ankith' }, { kn: 'ಅಂಕಿತಾ', en: 'Ankitha' }]);
  assert.deepEqual(m.map((x) => x.en), ['Ankith', 'Ankitha', 'Ankit']);
  assert.ok(spellingVariants('Siddamma').includes('Sidamma'));
  assert.equal(pickNumber('ಎರಡು'), 2);
  assert.equal(pickNumber('third one'), 3);
  assert.equal(pickNumber('ಯಾವುದೂ ಅಲ್ಲ'), 0);
});

test('spoken digits in Kannada and English, with double and triple', () => {
  assert.equal(spokenDigits('ಒಂಬತ್ತು ಎಂಟು ಡಬಲ್ ಏಳು'), '9877');
  assert.equal(spokenDigits('nine eight triple four zero'), '984440');
  assert.equal(spokenDigits('೯೮೪೫ 01 ಸೊನ್ನೆ'), '9845010');
  assert.deepEqual(groupDigits('123456789012', 'aadhaar'), ['1234', '5678', '9012']);
  assert.deepEqual(groupDigits('9845012345', 'mobile'), ['98450', '12345']);
});

test('Aadhaar Verhoeff check, mobile and account rules, and asking only for the missing part', () => {
  const base = '23412341234';
  const good = base + verhoeffDigit(base);
  assert.ok(verhoeffValid(good));
  assert.ok(!verhoeffValid(base + String((Number(verhoeffDigit(base)) + 1) % 10)));
  assert.deepEqual(checkNumber('aadhaar', good), { ok: true, missing: 0, reason: null });
  assert.deepEqual(checkNumber('aadhaar', good.slice(0, 8)), { ok: false, missing: 4, reason: 'short' });
  assert.equal(checkNumber('aadhaar', `1${good.slice(1)}`).ok, false);
  assert.equal(checkNumber('mobile', '9845012345').ok, true);
  assert.equal(checkNumber('mobile', '1845012345').reason, 'format');
  assert.equal(checkNumber('mobile', '98450').missing, 5);
});

test('IFSC spelled letter by letter, and the bank named offline', () => {
  assert.equal(spokenIfsc('ಎಸ್ ಬಿ ಐ ಎನ್ ಸೊನ್ನೆ ಸೊನ್ನೆ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು'), 'SBIN0012345');
  assert.equal(spokenIfsc('S B I N zero 0 1 2 3 4 5'), 'SBIN0012345');
  assert.equal(spokenIfsc('C N R B o 1 2 3 4 5 6'), 'CNRB0123456');
  assert.ok(ifscValid('SBIN0012345'));
  assert.ok(!ifscValid('SBIN1012345'));
  const banks = JSON.parse(readFileSync(new URL('../rules/ifsc-banks.json', import.meta.url), 'utf8')).banks;
  assert.equal(banks.SBIN, 'State Bank of India');
});

test('dates as spoken in Kannada and English', () => {
  assert.equal(knNumber('ಸಾವಿರದ ಒಂಬೈನೂರ ಐವತ್ತು'), 1950);
  assert.equal(knNumber('ಎರಡು ಸಾವಿರದ ಹತ್ತು'), 2010);
  assert.equal(knNumber('ಹತ್ತೊಂಬತ್ತು ನೂರ ಐವತ್ತು'), 1950);
  assert.equal(knNumber('ಸಾವಿರದ ಒಂಬೈನೂರ ಎಂಬತ್ತನಾಲ್ಕು'), 1984);
  assert.equal(spokenDate('ಹದಿನೈದು ಆಗಸ್ಟ್ ಸಾವಿರದ ಒಂಬೈನೂರ ಐವತ್ತು'), '1950-08-15');
  assert.equal(spokenDate('15 ಆಗಸ್ಟ್ 1950'), '1950-08-15');
  assert.equal(spokenDate('fifteen august nineteen fifty'), '1950-08-15');
  assert.equal(spokenDate('15/08/1950'), '1950-08-15');
  assert.equal(spokenDate('ಇಪ್ಪತ್ತೊಂದು ಮಾರ್ಚ್ ಸಾವಿರದ ಒಂಬೈನೂರ ಎಂಬತ್ತನಾಲ್ಕು'), '1984-03-21');
  assert.equal(spokenDate('nonsense'), null);
  assert.equal(showDate('1950-08-15'), '15-08-1950');
});
