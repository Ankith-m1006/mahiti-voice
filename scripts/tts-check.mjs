import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.addInitScript(() => {
  const orig = AudioBufferSourceNode.prototype.start;
  window.__sched = [];
  AudioBufferSourceNode.prototype.start = function (when) { window.__sched.push({ when, dur: this.buffer.duration, now: this.context.currentTime }); return orig.call(this, when); };
});
await p.goto('http://localhost:3000/');
await p.waitForTimeout(500);
await p.click('#rtiTile');
await p.waitForTimeout(1000);
await p.evaluate(() => window.mahiti.app.state && 0);
// a long answer like the e-Khata one
const t0 = Date.now();
await p.evaluate(() => { window.__done = false; });
await p.evaluate(() => new Promise((r) => {
  const lines = ['ಇದು ಗೃಹಲಕ್ಷ್ಮಿ ಯೋಜನೆ.', 'ಇದನ್ನು ಮಹಿಳಾ ಮತ್ತು ಮಕ್ಕಳ ಅಭಿವೃದ್ಧಿ ಇಲಾಖೆ ನೋಡಿಕೊಳ್ಳುತ್ತದೆ.', 'ಇದನ್ನು ನೀವೊಬ್ಬರೇ ಹಾಕಲು ಆಗುವುದಿಲ್ಲ; ಹತ್ತಿರದ ಗ್ರಾಮ ಒನ್ ಅಥವಾ ಬಾಪೂಜಿ ಸೇವಾ ಕೇಂದ್ರಕ್ಕೆ ಹೋಗಿ. ದಾಖಲೆಗಳನ್ನು ಸಿದ್ಧ ಮಾಡಿಕೊಳ್ಳಿ.', 'ಬೇಕಾದ ದಾಖಲೆಗಳು: ಆಧಾರ್, ಪಡಿತರ ಚೀಟಿ, ಬ್ಯಾಂಕ್ ಖಾತೆ, ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರ.', 'ಇದರಲ್ಲಿ ಕೆಲವು ವಿಷಯ ಖಚಿತವಿಲ್ಲ, ದಯವಿಟ್ಟು ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.', 'ವೆಬ್‌ಸೈಟ್ ತೆರೆಯಲೇ? "ತೆರೆ" ಎನ್ನಿ.'];
  window.__sched = [];
  window.mahiti.speak(lines, r);
}));
const s = await p.evaluate(() => window.__sched);
console.log('total', Date.now() - t0, 'ms, sentences', s.length);
let prevEnd = null;
for (const x of s) { const late = x.now > x.when + 0.01; console.log(`start ${x.when.toFixed(2)} dur ${x.dur.toFixed(2)} ${prevEnd !== null ? `gap ${(x.when - prevEnd).toFixed(2)}s` : ''}${late ? ' LATE' : ''}`); prevEnd = x.when + x.dur; }
console.log('errors', errs);
await b.close();
