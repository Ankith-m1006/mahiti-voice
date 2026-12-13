// Real Chrome + real Sarvam voice on the demo journey's spoken answer:
// demo profile -> "ನನಗೆ ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ ಬೇಕು" -> the answer must play
// sentence after sentence with no gap (scheduled on one audio clock).
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
await ctx.addInitScript(() => {
  window.__sched = [];
  const orig = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when) { window.__sched.push({ when, dur: this.buffer.duration, now: this.context.currentTime }); return orig.call(this, when); };
  // Scripted listener: hands over one queued answer per listening turn.
  window.__queue = [];
  class SR { constructor() { this.lang = ''; } start() { const t = setInterval(() => { if (window.__queue.length) { clearInterval(t); const text = window.__queue.shift(); const r = [{ transcript: text, confidence: 0.95 }]; r.isFinal = true; this.onresult?.({ resultIndex: 0, results: [r] }); setTimeout(() => this.onend?.(), 50); } }, 100); this._t = t; } stop() { clearInterval(this._t); this.onend?.(); } abort() { this.stop(); } }
  window.SpeechRecognition = SR; window.webkitSpeechRecognition = SR;
});
const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto('http://localhost:3000/?reset=demo');
await p.goto('http://localhost:3000/profile/');
await p.click('#demoFill');
await p.waitForURL(/from=profile/);
await p.waitForTimeout(800);
await p.click('#rtiTile');
await p.waitForFunction(() => !window.mahiti.app.speaking && window.mahiti.app.listening, null, { timeout: 30000 }).catch(() => {});
await p.evaluate(() => { window.__sched = []; window.__queue.push('ನನಗೆ ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ ಬೇಕು'); });
const t0 = Date.now();
await p.waitForFunction(() => document.querySelector('#screen-guide.active #gBody .g-cards'), null, { timeout: 30000 });
const tCard = Date.now() - t0;
await p.waitForFunction(() => !window.mahiti.app.speaking && window.__sched.length > 2, null, { timeout: 90000 });
const s = await p.evaluate(() => window.__sched);
let prev = null; let worst = 0; let late = 0;
for (const x of s) { if (prev !== null) worst = Math.max(worst, x.when - prev); if (x.now > x.when + 0.01) late += 1; prev = x.when + x.dur; }
const total = s.length ? (s.at(-1).when + s.at(-1).dur - s[0].when) : 0;
console.log(s.map((x) => x.dur.toFixed(1)).join(" "));
console.log(`card on screen ${tCard} ms; ${s.length} sentences, ${total.toFixed(1)} s of speech, largest gap ${worst.toFixed(2)} s, late starts ${late - 1 < 0 ? 0 : late - 1}`);
// Documents ready -> the application page must open (real voice, real timing).
const tYes = Date.now();
await p.evaluate(() => window.__queue.push('ಹೌದು'));
const opened = await p.waitForURL(/income-certificate\.html/, { timeout: 20000 }).then(() => true).catch(() => false);
console.log(`ಹೌದು -> application page ${opened ? `opened after ${Date.now() - tYes} ms` : 'DID NOT OPEN'}`);
console.log('ticks', await p.evaluate(() => localStorage.getItem('mahiti.demo.ticks.v1')), 'errors', errs);
await b.close();
