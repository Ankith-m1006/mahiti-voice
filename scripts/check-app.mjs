// Rehearsal check in real Chrome: node scripts/check-app.mjs <screenshot dir> [width]  (server on :3000; WARD=1 adds the ward change)
// Usage: node smoke.mjs <outdir> [width]
import { chromium } from 'playwright-core';
const out = process.argv[2]; const width = Number(process.argv[3] || 390);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width, height: 844 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:3000/');
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/1-home-${width}.png`, fullPage: false });
await page.evaluate(() => window.mahiti.begin('kn'));
const say = async (t) => { await page.evaluate((x) => window.mahiti.submit(x, 1), t); await page.waitForTimeout(150); };
for (const t of ['ನಮ್ಮ ವಾರ್ಡ್ 12 ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು ಬೇಕು', 'ವಾರ್ಡ್ 12, ತುಮಕೂರು', 'ಹೌದು', 'ಮಾರ್ಚ್ 2026 ರಿಂದ', 'ಸಿದ್ದಮ್ಮ', 'ಗುಬ್ಬಿ ರಸ್ತೆ, ತುಮಕೂರು', 'ಇಲ್ಲ', 'ಸರಿ']) await say(t);
await page.screenshot({ path: `${out}/2-talk-${width}.png`, fullPage: false });
if (process.env.WARD) { await say('ವಾರ್ಡ್ 12 ಅಲ್ಲ, ವಾರ್ಡ್ 14'); await page.waitForTimeout(900); await page.screenshot({ path: `${out}/3-ward-${width}.png` }); }
await say('ಮುಗಿಯಿತು');
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/4-ready-${width}.png`, fullPage: false });
const st = await page.evaluate(() => ({ stage: window.mahiti.app.state.stage, place: window.mahiti.app.state.draft?.place, office: window.mahiti.app.state.draft?.office?.en }));
console.log(JSON.stringify(st));
await page.evaluate(() => document.getElementById('requestsBtn')?.click());
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/5-requests-${width}.png`, fullPage: false });
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
