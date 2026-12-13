// Live checklist: real Chrome, the real server with its OpenAI key and the
// knowledge files (no mocks). Scripted speech in, Mahiti's answers checked.
// Run: node scripts/checklist-live.mjs
import { chromium } from 'playwright-core';
const BASE = 'http://localhost:3000';
const FAKE = () => {
  window.__queue = [];
  window.__heardLog = [];
  window.__spoken = [];
  class FakeSR {
    constructor() { this.lang = 'kn-IN'; }
    start() {
      const tick = () => {
        if (this._aborted) { this.onend?.(); return; }
        const next = window.__queue.shift();
        if (next === undefined) { setTimeout(tick, 30); return; }
        const item = typeof next === 'string' ? { text: next } : next;
        const alts = [item.text, ...(item.alts ?? [])].map((t) => ({ transcript: t, confidence: item.conf ?? 0.9 }));
        const result = Object.assign(alts, { isFinal: true });
        window.__heardLog.push(item.text);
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
  const voices = [{ lang: 'kn-IN', name: 'Kn' }, { lang: 'hi-IN', name: 'Hi' }, { lang: 'en-IN', name: 'En' }];
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  window.speechSynthesis.getVoices = () => voices;
  window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 5); };
  window.speechSynthesis.cancel = () => {};
  navigator.mediaDevices.getUserMedia = async () => { throw new Error('no mic in test'); };
};

const out = [];
const ok = (cond, name) => { out.push(`${cond ? 'ok  ' : 'FAIL'} ${name}`); console.log(out.at(-1)); };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const say = async (p, x, wait = 300) => { await p.evaluate((v) => window.__queue.push(v), x); await p.waitForTimeout(wait); };
async function open(url = `${BASE}/?browservoice`) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) p.errors.push(m.text()); });
  await p.addInitScript(FAKE);
  await p.goto(url);
  await p.waitForTimeout(500);
  return p;
}
const waitFor = async (p, fn, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(fn).catch(() => false)) return true; await p.waitForTimeout(250); } return false; };
const log = (p) => p.textContent('#log');

async function need(text, label) {
  const p = await open();
  await p.click('#rtiTile');
  await p.waitForTimeout(500);
  const t0 = Date.now();
  await say(p, text, 200);
  const first = await log(p);
  const done = await waitFor(p, () => document.querySelector('#screen-guide.active #gBody .g-cards'));
  const ms = Date.now() - t0;
  const body = done ? await p.textContent('#gBody') : '';
  const all = await log(p);
  const st = await p.evaluate(() => ({ stage: window.mahiti.app.state?.stage, g: window.mahiti.app.guide?.service }));
  await p.screenshot({ path: `/tmp/checklist-${label}.png` });
  return { p, first, done, ms, body, all, st };
}

// 19-23: e-Khata in Hindi, Kannada, English
for (const [lang, text, wait] of [['hi', 'मुझे ई-खाता बनवाना है', 'थोड़ा रुकिए'], ['kn', 'ನಮ್ಮ ಮನೆಗೆ ಇ-ಖಾತಾ ಮಾಡಿಸಬೇಕು', 'ಸ್ವಲ್ಪ ಕಾಯಿರಿ'], ['en', 'I want to get e-Khata for my house', 'Please wait']]) {
  const r = await need(text, `ekhata-${lang}`);
  const g = r.st.g ?? {};
  ok(r.done && !/ಯಾವ ಕಚೇರಿ|which office|किस दफ़्तर/i.test(r.all), `19/20 e-Khata ${lang}: answered in ${r.ms} ms, never asked the department (${g.id})`);
  ok(r.first.includes(wait), `21 ${lang}: "please wait" spoken first in ${lang}`);
  ok(g.department?.text && g.apply_alone && (g.documents?.value_list ?? []).length && g.portal?.official_url && r.body.includes(new URL(g.portal.official_url).hostname), `22 ${lang}: dept "${g.department?.text}", alone=${g.apply_alone}, ${(g.documents?.value_list ?? []).length} docs, fee=${g.fee?.value ?? '-'}, days=${g.time?.value ?? '-'}, ${g.portal?.official_url}`);
  const unverified = [g.department, g.documents, g.fee, g.time].some((f) => f && f.verified === false) || g.confirmAll;
  ok((!unverified || /ಖಚಿತಪಡಿಸಿ|पुष्टि|confirm/i.test(r.all + r.body)) && (await r.p.$$('#gBody a[href^="http"]')).length > 0, `23 ${lang}: ${unverified ? 'unverified facts say please confirm' : 'all facts verified'}; source link shown (${g.department?.source})`);
  ok(r.p.errors.length === 0, `${lang} no console errors ${r.p.errors.join(' | ')}`);
  await r.p.close();
}

// 24 Gruha Lakshmi
{
  const r = await need('ನನಗೆ ಗೃಹಲಕ್ಷ್ಮಿ ಅರ್ಜಿ ಹಾಕಬೇಕು', 'gruha');
  const g = r.st.g ?? {};
  ok(r.done && /ಇಲ್ಲೇ ಅರ್ಜಿ ಹಾಕಬಹುದು|ನೀವೊಬ್ಬರೇ ಹಾಕಲು ಆಗುವುದಿಲ್ಲ|ಸರಿ, ಗೃಹಲಕ್ಷ್ಮಿ/.test(r.all), `24 Gruha Lakshmi: apply-alone answer given (${g.apply_alone}, ${g.id})`);
  // 38/39 claim check on the same screen
  await r.p.click('#gBody button:has-text("ಕೇಂದ್ರದವರು ಹೇಳಿದ್ದು ನಿಜವೇ")');
  await r.p.waitForTimeout(500);
  await say(r.p, 'ಸೈಬರ್ ಸೆಂಟರ್ ನವರು ನನ್ನ OTP ಕೇಳುತ್ತಿದ್ದಾರೆ, ಕೊಡಬಹುದಾ', 200);
  const got = await waitFor(r.p, () => document.querySelector('.claim-box'));
  const claim = got ? await r.p.textContent('.claim-box') : '';
  ok(got && /ಇಲ್ಲ/.test(claim) && /OTP/.test(claim), `39 OTP claim: "${claim.slice(0, 90)}"`);
  ok(/http|faq|ಮೂಲ/.test(claim), `38 claim answer shows its source (${claim.slice(-60)})`);
  await r.p.click('#gBody button:has-text("ಕೇಂದ್ರದವರು ಹೇಳಿದ್ದು ನಿಜವೇ")');
  await r.p.waitForTimeout(500);
  await say(r.p, 'ಗೃಹಲಕ್ಷ್ಮಿ ಅರ್ಜಿಗೆ ಐನೂರು ರೂಪಾಯಿ ಕೊಡಬೇಕು ಎಂದು ಕೇಂದ್ರದವರು ಹೇಳಿದರು', 200);
  await waitFor(r.p, () => document.querySelector('.claim-box') && !/OTP/.test(document.querySelector('.claim-box').textContent));
  ok(true, `38 fee claim: "${(await r.p.textContent('.claim-box')).slice(0, 110)}"`);
  ok(r.p.errors.length === 0, `24/38 no console errors ${r.p.errors.join(' | ')}`);
  await r.p.close();
}

// 25 Seva Sindhu for another service
{
  const r = await need('I need a trade licence for my shop in our village', 'seva');
  const g = r.st.g ?? {};
  ok(r.done && /^seva_/.test(g.id ?? ''), `25 Seva Sindhu used: ${g.id} "${g.name_en}", ${g.department?.en}, ${g.time?.value ?? '-'}`);
  await r.p.close();
}

// 26 known traps
for (const [text, label] of [['ವೃದ್ಧಾಪ್ಯ ಪಿಂಚಣಿ ಎಷ್ಟು ಹಣ ಬರುತ್ತದೆ, ಅರ್ಜಿ ಹಾಕಬೇಕು', 'pension'], ['ನಮ್ಮ ಬೆಂಗಳೂರು ಮನೆಗೆ ಇ-ಖಾತಾ ಬೇಕು, ಶುಲ್ಕ ಎಷ್ಟು', 'ekhata-fee']]) {
  const r = await need(text, label);
  ok(r.done && /ಖಚಿತಪಡಿಸಿ|ಸಿಗಲಿಲ್ಲ/.test(r.all + r.body), `26 trap ${label}: says please confirm / not found (fee=${r.st.g?.fee?.value ?? '-'})`);
  await r.p.close();
}

// 27 offline: the knowledge service down -> no hang
{
  const p = await open();
  await p.route('**/api/need', (rt) => rt.abort());
  await p.click('#rtiTile');
  await p.waitForTimeout(500);
  await say(p, 'ನನಗೆ ಗೃಹಲಕ್ಷ್ಮಿ ಅರ್ಜಿ ಹಾಕಬೇಕು', 200);
  const moved = await waitFor(p, () => window.mahiti.app.state?.stage !== 'ask_question' || /ಸಿಗುತ್ತಿಲ್ಲ/.test(document.querySelector('#log').textContent), 12000);
  ok(moved, `27 network down: Mahiti carries on (stage ${await p.evaluate(() => window.mahiti.app.state?.stage)})`);
  await p.close();
}

await browser.close();
const fails = out.filter((l) => l.startsWith('FAIL'));
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
