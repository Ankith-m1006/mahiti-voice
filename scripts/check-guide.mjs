// Rehearsal check in real Chrome: node scripts/check-guide.mjs <screenshot dir>  (server on :3000)
import { chromium } from 'playwright-core';
const out = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:3000/');
await page.waitForTimeout(300);
await page.click('#guideTile');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/guide-ask.png` });
for (const t of ['ರೇಷನ್ ಕಾರ್ಡ್ ಬೇಕು', 'ಮುಂದೆ']) { await page.evaluate((x) => window.mahiti.submit(x, 1), t); await page.waitForTimeout(200); }
await page.screenshot({ path: `${out}/guide-ration.png` });
console.log(await page.evaluate(() => [document.getElementById('gTitle').textContent, document.querySelector('.g-doc.now')?.textContent]));
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
