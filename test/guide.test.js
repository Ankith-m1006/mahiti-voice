import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { guideStart, guideHandle, findService, serviceLines } from '../public/shared/guide.js';

const { services } = JSON.parse(readFileSync(new URL('../rules/services-karnataka.json', import.meta.url), 'utf8'));
const FACTS = ['status', 'portal', 'fee', 'time', 'documents', 'offline', 'how', 'mobile'];

test('every service fact has a source URL and a verified flag', () => {
  assert.equal(services.length, 5);
  for (const s of services) {
    for (const k of FACTS) {
      if (!s[k]) continue;
      assert.match(s[k].source, /^https:\/\//, `${s.id}.${k}`);
      assert.equal(typeof s[k].verified, 'boolean', `${s.id}.${k}`);
    }
  }
});

test('spoken requests find the right service in three languages', () => {
  assert.equal(findService('ರೇಷನ್ ಕಾರ್ಡ್ ಬೇಕು', services).id, 'ration_card');
  assert.equal(findService('I need an income certificate', services).id, 'income_caste');
  assert.equal(findService('पासपोर्ट बनवाना है', services).id, 'passport');
  assert.equal(findService('ಆಧಾರ್ ವಿಳಾಸ ಬದಲಿಸಬೇಕು', services).id, 'aadhaar_update');
  assert.equal(findService('ನನ್ನ ಪಿಂಚಣಿ ನಿಂತಿದೆ', services).id, 'pension');
  assert.equal(findService('banana', services), null);
});

test('ration card says honestly that new cards are suspended; unverified facts say please confirm', () => {
  const lines = serviceLines(services.find((s) => s.id === 'ration_card'), 'kn');
  assert.match(lines[0], /ನಿಂತಿವೆ/);
  assert.doesNotMatch(lines[0], /ದೃಢೀಕರಿಸಿ/); // official
  assert.ok(lines.some((l) => /ಶುಲ್ಕ/.test(l) && /ದೃಢೀಕರಿಸಿ/.test(l))); // fee is unverified
  const en = serviceLines(services.find((s) => s.id === 'passport'), 'en');
  assert.ok(en.some((l) => /2,500/.test(l) && !/confirm/.test(l))); // MEA gazette: verified
});

test('documents are read one by one with next and back', () => {
  let r = guideStart('kn');
  assert.match(r.say[0], /ಯಾವ ಸೇವೆ/);
  r = guideHandle(r.state, 'ರೇಷನ್ ಕಾರ್ಡ್ ಬೇಕು', services);
  assert.equal(r.state.service.id, 'ration_card');
  assert.match(r.say.at(-1), /ದಾಖಲೆ 1: ಕುಟುಂಬದ ಎಲ್ಲರ ಆಧಾರ್/);
  r = guideHandle(r.state, 'ಮುಂದೆ', services);
  assert.match(r.say[0], /ದಾಖಲೆ 2/);
  r = guideHandle(r.state, 'ಹಿಂದೆ', services);
  assert.match(r.say[0], /ದಾಖಲೆ 1/);
  for (let i = 0; i < 5; i += 1) r = guideHandle(r.state, 'ಮುಂದೆ', services);
  assert.ok(r.effects.includes('docsDone'));
  r = guideHandle(r.state, 'passport', services);
  assert.equal(r.state.service.id, 'passport');
});
