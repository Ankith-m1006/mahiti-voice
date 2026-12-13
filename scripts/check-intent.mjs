// Intent hand-off check in real Chrome: the Mahiti app opens a site with
// #mahiti=<base64 JSON>; the helper greets with the reason, lists the
// documents, drops the hash, remembers the intent, and fills from its profile.
// Usage: node scripts/check-intent.mjs   (server on :3000)
import { chromium } from 'playwright-core';

const BASE = 'http://localhost:3000';
const fails = [];
const ok = (cond, what) => { if (!cond) fails.push(what); console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); };

// Same fake mic and voice as scripts/e2e.mjs.
const FAKE = () => {
  window.__queue = [];
  window.__spoken = [];
  class FakeSR {
    start() {
      const tick = () => {
        if (this._aborted) { this.onend?.(); return; }
        const next = window.__queue.shift();
        if (next === undefined) { setTimeout(tick, 30); return; }
        const result = Object.assign([{ transcript: next, confidence: 0.9 }], { isFinal: true });
        this.onresult?.({ resultIndex: 0, results: [result] });
        setTimeout(() => this.onend?.(), 10);
      };
      setTimeout(tick, 20);
    }
    stop() { this._aborted = true; }
    abort() { this._aborted = true; }
  }
  window.SpeechRecognition = FakeSR;
  window.webkitSpeechRecognition = FakeSR;
  const voices = [{ lang: 'kn-IN', name: 'Kn' }, { lang: 'en-IN', name: 'En' }];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  window.speechSynthesis.getVoices = () => voices;
  window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 5); };
  window.speechSynthesis.cancel = () => {};
  navigator.mediaDevices.getUserMedia = async () => { throw new Error('no mic in test'); };
};

const intent = { service: 'Gruha Lakshmi', service_text: 'ಗೃಹಲಕ್ಷ್ಮಿ', lang: 'kn', documents: ['ಆಧಾರ್', 'ಪಡಿತರ ಚೀಟಿ'], profile: { name: 'Siddamma (DEMO)', district: 'Tumakuru', taluk: 'Gubbi', gender: 'female' } };
const b64 = Buffer.from(JSON.stringify(intent), 'utf8').toString('base64');
const url = `${BASE}/demo/ration-card-form.html?browservoice#mahiti=${b64}`;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
p.on('pageerror', (e) => errors.push(String(e)));
await p.addInitScript(FAKE);
await p.goto(url);
await p.waitForFunction(() => window.mahitiForm?.state?.intent, null, { timeout: 5000 }).catch(() => {});
await p.waitForTimeout(300);

const ui = () => p.evaluate(() => {
  const r = document.querySelector('[data-mahiti-ui]').shadowRoot;
  return { open: !r.querySelector('.panel').classList.contains('hidden'), q: r.querySelector('#question').textContent, docs: r.querySelector('#intentDocs')?.textContent ?? '', later: r.querySelector('#intentLater')?.textContent ?? '', hash: location.hash, href: location.href };
});
let u = await ui();
ok(u.open, 'panel opens by itself');
ok(u.q.includes('ಗೃಹಲಕ್ಷ್ಮಿ') && u.q.includes('ಸಲ್ಲಿಸು ಬಟನ್ ನೀವೇ ಒತ್ತಿ'), `greeting names the service (${u.q})`);
ok(u.docs.includes('ಆಧಾರ್') && u.docs.includes('ಪಡಿತರ ಚೀಟಿ'), `documents listed (${u.docs})`);
ok(u.later.includes('ದಾಖಲೆ ಇಲ್ಲ'), 'documents-not-ready button shown');
ok(u.hash === '' && !u.href.includes('mahiti='), `hash removed (${u.href})`);
ok(await p.evaluate(() => (window.__spoken || []).some((t) => t.includes('ಗೃಹಲಕ್ಷ್ಮಿ'))), 'greeting spoken');

// Survives a reload of the same site (no hash this time).
await p.goto(`${BASE}/demo/ration-card-form.html?browservoice`);
await p.waitForTimeout(600);
u = await ui();
ok(u.open && u.q.includes('ಗೃಹಲಕ್ಷ್ಮಿ'), 'intent remembered after navigation');

// "Documents not ready" records it for later.
await p.evaluate(() => document.querySelector('[data-mahiti-ui]').shadowRoot.querySelector('#intentLater').click());
await p.waitForTimeout(300);
const recent = await p.evaluate(() => JSON.parse(localStorage.getItem('mahitiRecent') || '[]'));
ok(recent[0]?.step === 'stepDocs' && recent[0]?.missing?.length === 2 && recent[0]?.title === 'ಗೃಹಲಕ್ಷ್ಮಿ', `not-ready recorded (${JSON.stringify(recent[0])})`);
u = await ui();
ok(u.q.includes('ಮತ್ತೆ ಬನ್ನಿ'), 'says come back any time');

// Fill the form: district, taluk, name, gender come from the intent profile.
await p.evaluate(() => window.mahitiForm.start());
await p.waitForTimeout(400);
const a = async (t) => { await p.evaluate((x) => window.mahitiForm.answer(x), t); await p.waitForTimeout(150); };
for (let k = 0; k < 4; k += 1) await a('ಸರಿ');
const v = await p.evaluate(() => { const f = document.getElementById('f'); return { district: f.district.value, taluk: f.taluk.value, name: f.name.value, gender: f.gender.value, aadhaar: f.aadhaar.value, sent: document.getElementById('sent')?.textContent ?? '' }; });
ok(v.district === 'TMK', `district from intent (${v.district})`);
ok(v.taluk === 'Gubbi', `taluk from intent (${v.taluk})`);
ok(v.name === 'Siddamma (DEMO)', `name from intent (${v.name})`);
ok(v.gender === 'F', `gender from intent (${v.gender})`);
ok(v.aadhaar === '', 'Aadhaar not filled from intent');
ok(!v.sent.trim(), 'form not submitted');

ok(!errors.length, `no console errors ${errors.length ? JSON.stringify(errors) : ''}`);
await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
process.exit(fails.length ? 1 : 0);
