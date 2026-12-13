import test from 'node:test';
import assert from 'node:assert/strict';
import {
  transliterate, panelCommand, fieldKind, wantsEnglish, labelFor, matchOption, parseDate, valueFor, readBack,
} from '../extension/lib/formkit.js';

test('names are transliterated, not translated', () => {
  assert.equal(transliterate('ಸಿದ್ದಮ್ಮ'), 'Siddamma');
  assert.equal(transliterate('ರಮೇಶ್ ಕುಮಾರ್'), 'Ramesh Kumar');
  assert.equal(transliterate('ಲಕ್ಷ್ಮಿ ದೇವಿ'), 'Lakshmi Devi');
  assert.equal(transliterate('ತುಮಕೂರು'), 'Tumakuru');
  assert.equal(transliterate('ಗುಬ್ಬಿ'), 'Gubbi');
  assert.equal(transliterate('ಗಂಗಮ್ಮ'), 'Gangamma');
  assert.equal(transliterate('सुनीता शर्मा'), 'Sunita Sharma');
  assert.equal(transliterate('Already English'), 'Already English');
});

test('panel commands in three languages, long answers are not commands', () => {
  assert.equal(panelCommand('ಸರಿ'), 'next');
  assert.equal(panelCommand('ಬದಲಿಸಿ'), 'redo');
  assert.equal(panelCommand('ಬಿಡಿ'), 'skip');
  assert.equal(panelCommand('ಹಿಂದೆ'), 'back');
  assert.equal(panelCommand('ನಿಲ್ಲಿಸಿ'), 'stop');
  assert.equal(panelCommand('skip'), 'skip');
  assert.equal(panelCommand('ಸಿದ್ದಮ್ಮ'), null);
  assert.equal(panelCommand('my name is sari devi from the village'), null);
});

test('captcha, OTP, password and file fields are never filled', () => {
  assert.equal(fieldKind({ type: 'text', label: 'Captcha *' }), 'captcha');
  assert.equal(fieldKind({ type: 'text', label: 'Enter OTP' }), 'otp');
  assert.equal(fieldKind({ type: 'password', label: 'Password' }), 'password');
  assert.equal(fieldKind({ type: 'file', label: 'Upload photo' }), 'file');
  assert.equal(fieldKind({ type: 'text', label: 'ಆಧಾರ್ ಸಂಖ್ಯೆ / Aadhaar No.' }), 'aadhaar');
  assert.equal(fieldKind({ tag: 'select', type: 'select', label: 'District' }), 'select');
  assert.equal(fieldKind({ type: 'text', label: 'ಜನ್ಮ ದಿನಾಂಕ / Date of birth' }), 'date');
});

test('bilingual labels: speak the Kannada part, know when English is wanted', () => {
  assert.equal(labelFor('ಜಿಲ್ಲೆ / District *', 'kn'), 'ಜಿಲ್ಲೆ');
  assert.equal(labelFor('ಜಿಲ್ಲೆ / District *', 'en'), 'District');
  assert.ok(wantsEnglish({ label: 'ಅರ್ಜಿದಾರರ ಹೆಸರು (ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ) / Applicant name in English *' }));
  assert.ok(!wantsEnglish({ label: 'ವಿಳಾಸ / Address' }));
});

test('spoken answers match select and radio options in either script', () => {
  const districts = [{ value: '', text: '-- Select --' }, { value: 'BLR', text: 'Bengaluru Urban' }, { value: 'TMK', text: 'Tumakuru' }, { value: 'MYS', text: 'Mysuru' }];
  assert.equal(matchOption('ತುಮಕೂರು', districts).value, 'TMK');
  assert.equal(matchOption('mysore', districts).value, 'MYS');
  assert.equal(matchOption('ಬಾಳೆಹಣ್ಣು', districts), null);
  const gender = [{ value: 'M', text: 'Male' }, { value: 'F', text: 'Female' }, { value: 'O', text: 'Other' }];
  assert.equal(matchOption('ಹೆಣ್ಣು', gender).value, 'F');
  assert.equal(matchOption('ಮಹಿಳೆ', gender).value, 'F');
});

test('dates, Aadhaar, phone and names become the right value', () => {
  assert.equal(parseDate('12 ಮಾರ್ಚ್ 1980'), '1980-03-12');
  assert.equal(parseDate('೧೨/೦೩/೧೯೮೦'), '1980-03-12');
  assert.equal(parseDate('March 12 1980'), '1980-03-12');
  assert.equal(parseDate('ನಿನ್ನೆ'), null);
  assert.equal(valueFor('aadhaar', '೧೨೩೪ ೫೬೭೮ ೯೦೧೨'), '1234 5678 9012');
  assert.equal(valueFor('aadhaar', '1234'), null);
  assert.equal(valueFor('phone', '98450 12345'), '9845012345');
  assert.equal(valueFor('text', 'ಸಿದ್ದಮ್ಮ', { english: true }), 'Siddamma');
  assert.equal(valueFor('text', 'ಸಿದ್ದಮ್ಮ', { english: false }), 'ಸಿದ್ದಮ್ಮ');
  assert.equal(readBack('aadhaar', '1234 5678 9012'), '1 2 3 4, 5 6 7 8, 9 0 1 2');
});

test('spoken labels drop the "(in English)" note', () => {
  assert.equal(labelFor('ಅರ್ಜಿದಾರರ ಹೆಸರು (ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ) / Applicant name in English *', 'kn'), 'ಅರ್ಜಿದಾರರ ಹೆಸರು');
  assert.equal(labelFor('ಅರ್ಜಿದಾರರ ಹೆಸರು (ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ) / Applicant name in English *', 'en'), 'Applicant name');
});

test('"Female" is never matched as "Male" (the word contains it)', () => {
  const gender = [{ value: 'M', text: 'Male' }, { value: 'F', text: 'Female' }, { value: 'O', text: 'Other' }];
  assert.equal(matchOption('Female', gender).value, 'F');
  assert.equal(matchOption('female', gender).value, 'F');
  assert.equal(matchOption('Male', gender).value, 'M');
  assert.equal(matchOption('ಫೀಮೇಲ್', gender).value, 'F');
  assert.equal(matchOption('ಹೆಣ್ಣು', gender).value, 'F');
  assert.equal(matchOption('ಗಂಡು', gender).value, 'M');
  const gender2 = [{ value: 'F', text: 'ಮಹಿಳೆ / Female' }, { value: 'M', text: 'ಪುರುಷ / Male' }];
  assert.equal(matchOption('Male', gender2).value, 'M');
});
