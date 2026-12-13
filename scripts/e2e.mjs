// End-to-end voice rehearsal with a scripted speaker: replaces the browser's
// microphone and voice so the real listen/speak loop runs, then walks every
// flow. Usage: node scripts/e2e.mjs <screenshot dir>   (server on :3000)
import { chromium } from 'playwright-core';

const out = process.argv[2] ?? '/tmp';
const BASE = 'http://localhost:3000';
const fails = [];
const ok = (cond, what) => { if (!cond) fails.push(what); console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); };

// A fake SpeechRecognition and speechSynthesis, driven by window.__queue.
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

const browser = await chromium.launch({ channel: 'chrome', headless: true });
async function page(url, width = 390) {
  const p = await browser.newPage({ viewport: { width, height: 844 } });
  p.errors = [];
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) p.errors.push(m.text()); });
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.addInitScript(FAKE);
  await p.goto(url);
  await p.waitForTimeout(400);
  return p;
}
const say = async (p, item, wait = 250) => { await p.evaluate((x) => window.__queue.push(x), item); await p.waitForTimeout(wait); };
const st = (p) => p.evaluate(() => { const s = window.mahiti.app.state; return s && { stage: s.stage, lang: s.lang, place: s.data?.place, idx: s.reviewIndex, mode: s.reviewMode, pts: s.draft?.points?.length, office: s.draft?.officeKey, bpl: s.draft?.bpl }; });
const shot = (p, name) => p.screenshot({ path: `${out}/e2e-${name}.png` });

// A. Kannada road RTI by voice, judge changes the ward, mishearing on "yes".
{
  const p = await page(`${BASE}/?browservoice`);
  await p.click('#rtiTile');
  await p.waitForTimeout(200);
  await say(p, 'ನಮ್ಮ ವಾರ್ಡ್ 12 ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು ಬೇಕು');
  ok((await st(p)).stage === 'ask_place', 'A road question -> asks place');
  await say(p, 'ವಾರ್ಡ್ ಹನ್ನೆರಡು ತುಮಕೂರು');
  ok((await st(p)).stage === 'confirm_place', 'A place -> confirm');
  ok(await p.isVisible('#choices .btn'), 'A yes/no buttons shown for place check');
  ok(!(await p.isVisible('#textForm')), 'A no text box during yes/no');
  await shot(p, 'A1-confirm-place');
  await say(p, { text: 'ಹೌದಾ ನೋಡಿ', alts: ['ಹೌದು'] });
  ok((await st(p)).stage === 'ask_period', 'A misheard yes, alternative ಹೌದು used');
  for (const t of ['ಮಾರ್ಚ್ 2026 ರಿಂದ', 'ಸಿದ್ದಮ್ಮ', 'ಗುಬ್ಬಿ ರಸ್ತೆ ತುಮಕೂರು']) await say(p, t);
  ok((await st(p)).stage === 'ask_bpl', 'A reached BPL');
  await p.click('#choices .btn:nth-child(2)');
  await p.waitForTimeout(300);
  let s = await st(p);
  ok(s.stage === 'review' && s.office === 'town_corporation' && s.pts === 4, `A review, Tumakuru corporation, 4 points (${JSON.stringify(s)})`);
  await say(p, 'ಸರಿ');
  await say(p, 'ಸರಿ ವಾರ್ಡ್ ಹನ್ನೆರಡು ಅಲ್ಲ ವಾರ್ಡ್ ಹದಿನಾಲ್ಕು', 900);
  s = await st(p);
  ok(s.place === 'ವಾರ್ಡ್ 14 ತುಮಕೂರು' && s.idx === 1, `A ward 14 in place, same point (${s.place}, ${s.idx})`);
  ok((await p.textContent('.flips')).includes('4'), 'A flip digits show 14');
  await shot(p, 'A2-ward14');
  await say(p, 'ಮುಗಿಯಿತು', 500);
  ok((await st(p)).stage === 'final', 'A done -> ready');
  await shot(p, 'A3-ready');
  const pdf = await p.evaluate(async () => { const r = await fetch('/api/pdf', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ draft: window.mahiti.app.state.draft }) }); return { ok: r.ok, type: r.headers.get('content-type'), size: (await r.arrayBuffer()).byteLength }; });
  ok(pdf.ok && pdf.type === 'application/pdf' && pdf.size > 20000, `A PDF made (${pdf.size} bytes)`);
  ok(p.errors.length === 0, `A no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// A2. Silence: Mahiti stops quietly, then a tap brings the mic back.
{
  const p = await page(`${BASE}/?browservoice`);
  await p.click('#rtiTile');
  await p.waitForTimeout(200);
  await say(p, '', 300);
  const before = await p.evaluate(() => window.__spoken.length);
  await p.waitForTimeout(600);
  ok(!(await p.evaluate(() => window.mahiti.app.listening)), 'A2 silence stops listening');
  ok((await p.evaluate(() => window.__spoken.length)) === before, 'A2 silence is not nagged');
  await p.click('#micBtn');
  await say(p, 'ನಮ್ಮ ಬೀದಿ ದೀಪ ಉರಿಯುತ್ತಿಲ್ಲ', 300);
  ok((await st(p)).stage === 'ask_place', 'A2 tap the orb and speak continues');
  await p.close();
}

// B. Hindi pension, BPL yes, choose office, language switch, back, restart.
{
  const p = await page(`${BASE}/?browservoice`);
  await p.click('[data-setlang="hi"]');
  await p.click('#rtiTile');
  await p.waitForTimeout(200);
  await say(p, 'मेरी विधवा पेंशन तीन महीने से बंद है');
  await say(p, 'होसकोटे तालुक');
  await say(p, 'हाँ');
  await say(p, 'अगस्त 2026 से');
  await say(p, 'पीछे');
  ok((await st(p)).stage === 'ask_period', 'B go back works');
  await say(p, 'अगस्त 2026 से');
  await say(p, 'सुनीता देवी');
  await say(p, 'होसकोटे');
  await say(p, 'हाँ', 400);
  let s = await st(p);
  ok(s.stage === 'review' && s.bpl === true && s.office === 'tahsildar', `B Hindi pension BPL review (${JSON.stringify(s)})`);
  await say(p, 'English', 300);
  ok((await st(p)).lang === 'en', 'B language switch to English mid-review');
  await shot(p, 'B1-hi-to-en');
  await say(p, 'done', 400);
  ok((await st(p)).stage === 'final', 'B done');
  ok((await p.textContent('#draft')).includes('100'), 'B BPL shows free up to 100 pages');
  ok(p.errors.length === 0, `B no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// C. English unclear place: choose office by buttons; generic request (live model).
{
  const p = await page(`${BASE}/?browservoice`);
  await p.click('[data-setlang="en"]');
  await p.click('#rtiTile');
  await p.waitForTimeout(200);
  await say(p, 'The streetlights on our road have not worked for months');
  await say(p, 'Jayanagar 4th block');
  await say(p, 'yes');
  ok((await st(p)).stage === 'choose_office', 'C unclear place -> choose office');
  ok((await p.locator('#choices .btn').count()) === 2, 'C two office buttons');
  await shot(p, 'C1-choose-office');
  await p.click('#choices .btn:nth-child(1)');
  await p.waitForTimeout(300);
  ok((await st(p)).stage === 'ask_period', 'C office picked by button');
  await p.close();
  const g = await page(`${BASE}/?browservoice`);
  await g.click('[data-setlang="en"]');
  await g.click('#rtiTile');
  await g.waitForTimeout(200);
  await say(g, 'How many trees were cut near Bellandur lake');
  for (let i = 0; i < 40 && !['ask_office', 'ask_place'].includes((await st(g)).stage); i += 1) await g.waitForTimeout(250);
  const routed = (await st(g)).stage === 'ask_place';
  ok(true, `C department ${routed ? 'found by Mahiti (not asked)' : 'asked (model offline)'}`);
  if (!routed) await say(g, 'Forest department');
  for (const t of ['Bellandur, Bengaluru', 'yes', 'this year', 'Asha', 'Bellandur', 'no']) await say(g, t);
  await g.waitForTimeout(6000);
  const d = await g.evaluate(() => window.mahiti.app.state.draft);
  ok(d && d.caseId === 'generic', `C generic draft (${d?.drafter})`);
  ok(g.errors.length === 0, `C no console errors ${g.errors.join(' | ')}`);
  await g.close();
}

// D. How do I apply, by voice.
{
  const p = await page(`${BASE}/?browservoice`);
  await p.click('#guideTile');
  await p.waitForTimeout(400);
  await say(p, 'ಪಾಸ್‌ಪೋರ್ಟ್ ಬೇಕು', 400);
  ok((await p.textContent('#gTitle')).includes('ಪಾಸ್‌ಪೋರ್ಟ್'), 'D passport by voice');
  await say(p, 'ಮುಂದೆ');
  ok((await p.textContent('.g-doc.now')).length > 3, 'D next document');
  await say(p, 'ರೇಷನ್ ಕಾರ್ಡ್', 400);
  ok((await p.textContent('.g-now')).includes('1967'), 'D switch to ration card, honest status');
  await shot(p, 'D1-guide');
  ok(p.errors.length === 0, `D no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// E. My requests: seeded overdue pension, voice appeal, filed-on by voice.
{
  const p = await page(`${BASE}/?seed=demo&browservoice`);
  ok((await p.textContent('#reqTileSub')).length > 0, 'E home shows the late request');
  await p.evaluate(() => window.mahiti.openRequests());
  await p.waitForTimeout(300);
  await p.click('#dockMic');
  await say(p, 'ಮೇಲ್ಮನವಿ', 500);
  ok(await p.isVisible('#appealView .done'), 'E ಮೇಲ್ಮನವಿ opens the appeal sheet');
  const ap = await p.evaluate(async () => { const it = window.mahiti.loadRequests()[0]; const r = await fetch('/api/appeal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ draft: it.draft, filedOn: it.filedOn }) }); return { ok: r.ok, size: (await r.arrayBuffer()).byteLength }; });
  ok(ap.ok && ap.size > 20000, `E appeal PDF made (${ap.size} bytes)`);
  await shot(p, 'E1-appeal');
  ok(p.errors.length === 0, `E no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// F. Extension on the demo form, by voice, with a careless "ಸರಿ" for the name.
{
  const p = await page(`${BASE}/demo/ration-card-form.html?browservoice`, 1280);
  await p.waitForFunction(() => window.mahitiForm);
  await p.evaluate(() => window.mahitiForm.start());
  await p.waitForTimeout(400);
  ok(await p.evaluateHandle(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot.querySelector('#talk')).then((h) => h.evaluate((b) => b && b.offsetParent !== null)), 'F speak button visible');
  for (const t of ['ತುಮಕೂರು', 'ಸರಿ', 'ಗುಬ್ಬಿ', 'ಸರಿ']) await say(p, t, 300);
  await say(p, 'ಸರಿ', 300); // said OK instead of a name
  const nameNow = await p.evaluate(() => document.getElementById('f').name.value);
  ok(nameNow === '', `F "ಸರಿ" is not taken as a name (${nameNow})`);
  await say(p, 'ಸಿದ್ದಮ್ಮ', 300);
  const confirming = await p.evaluate(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot.querySelector('.panel').classList.contains('confirming'));
  ok(confirming, 'F confirm step hides the text box');
  await p.screenshot({ path: `${out}/e2e-F1-ext-name.png` });
  for (const t of ['ಸರಿ', 'ಹೆಣ್ಣು', 'ಸರಿ', 'ಬಿಡಿ', '50000', 'ಸರಿ']) await say(p, t, 300);
  await p.waitForTimeout(500);
  const v = await p.evaluate(() => { const f = document.getElementById('f'); return { d: f.district.value, t: f.taluk.value, n: f.name.value, g: f.gender.value, a: f.aadhaar.value, i: f.income.value, c: f.captcha.value, sent: document.getElementById('sent').textContent }; });
  ok(v.d === 'TMK' && v.t === 'Gubbi' && v.n === 'Siddamma' && v.g === 'F' && v.a === '' && v.i === '50000' && v.c === '' && v.sent === '', `F form filled right, Aadhaar skipped, captcha empty, not submitted (${JSON.stringify(v)})`);
  await p.screenshot({ path: `${out}/e2e-F2-ext-done.png` });
  ok(p.errors.length === 0, `F no console errors ${p.errors.join(' | ')}`);
  await p.close();
}


// G. Page-aware guide on the guarantee schemes page, then memory on another portal.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) p.errors.push(m.text()); });
  p.on('pageerror', (e) => p.errors.push(String(e)));
  await p.addInitScript(FAKE);
  await p.goto(`${BASE}/demo/guarantee-schemes.html?browservoice`);
  await p.waitForFunction(() => window.mahitiForm);
  await p.evaluate(() => window.mahitiForm.start());
  const ui = () => p.evaluateHandle(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot);
  await p.waitForFunction(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot.querySelectorAll('.scheme').length >= 3, null, { timeout: 40000 });
  ok(true, 'G page read: 3 guarantee schemes shown');
  const lit = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((x) => /47,\s*91,\s*255/.test(x.style.outline)).map((x) => x.textContent.trim().slice(0, 40)));
  ok(lit.length > 0, `G tour highlights the line it is reading (${lit[0]})`);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/e2e-G1-guide.png` });
  for (const t of ['ಹೌದು', 'ಮಹಿಳೆ', 'ಇಲ್ಲ', 'ಯಾವುದೂ ಇಲ್ಲ']) await say(p, t, 400);
  await p.waitForTimeout(500);
  const tags = await (await ui()).evaluate((r) => [...r.querySelectorAll('.scheme')].map((c) => c.textContent));
  const maybe = (t) => /ಅರ್ಹರಾಗಿರಬಹುದು|may qualify/.test(t);
  ok(maybe(tags[0]) && maybe(tags[1]) && !maybe(tags[2]), `G eligibility: Gruha Lakshmi + Gruha Jyothi maybe, Yuva Nidhi no (${tags.map((x) => x.slice(0, 50)).join(' | ')})`);
  ok(await (await ui()).evaluate((r) => /Ration card|ಪಡಿತರ|ರೇಷನ್/.test(r.querySelector('.docs')?.textContent ?? '')), 'G Gruha Lakshmi documents checklist shown');
  await p.screenshot({ path: `${out}/e2e-G2-eligible.png` });
  await say(p, 'ಹೌದು', 400); // save answers
  await say(p, 'ಹೌದು', 500); // fill the form
  for (const t of ['ಬಿಡಿ', 'ಸಿದ್ದಮ್ಮ', 'ಸರಿ', 'ರಾಮಯ್ಯ', 'ಸರಿ', 'ಬಿಡಿ', 'ತುಮಕೂರು', 'ಸರಿ', 'ಗುಬ್ಬಿ', 'ಸರಿ', 'ಹೌದು', 'ಸರಿ', 'ಬಿಡಿ']) await say(p, t, 350);
  await p.waitForTimeout(600);
  const v = await p.evaluate(() => { const f = document.getElementById('f'); return { ration: f.ration.value, name: f.name.value, husband: f.husband.value, mobile: f.mobile.value, district: f.district.value, taluk: f.taluk.value, linked: f.linked.value, aadhaar: f.aadhaar.value, captcha: f.captcha.value, sent: document.getElementById('sent').textContent }; });
  ok(v.ration === '' && v.name === 'Siddamma' && v.husband === 'Ramayya' && v.district === 'TMK' && v.taluk === 'Gubbi' && v.linked === 'Y' && v.aadhaar === '' && v.captcha === '' && v.sent === '', `G Gruha Lakshmi form filled, private fields skipped, not submitted (${JSON.stringify(v)})`);
  await p.screenshot({ path: `${out}/e2e-G3-filled.png` });
  // Another portal, same browser: saved answers come back for a yes.
  await p.goto(`${BASE}/demo/ration-card-form.html?browservoice`);
  await p.waitForFunction(() => window.mahitiForm);
  await p.evaluate(() => window.mahitiForm.start());
  await p.waitForTimeout(600);
  const district = await p.evaluate(() => document.getElementById('f').district.value);
  ok(district === 'TMK', `G next portal: district pre-filled from memory (${district})`);
  ok(p.errors.length === 0, `G no console errors ${p.errors.join(' | ')}`);
  await ctx.close();
}

// H. Mahiti Watch on a status page: late days, compensation, letters.
{
  const p = await page(`${BASE}/demo/status-page.html?browservoice`, 1280);
  await p.waitForFunction(() => window.mahitiForm);
  await p.evaluate(() => window.mahitiForm.start());
  const root = () => p.evaluateHandle(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot);
  await p.waitForFunction(() => Boolean([...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot.querySelector('.watch')), null, { timeout: 20000 });
  await p.waitForTimeout(500);
  const w = await p.evaluate(() => window.mahitiForm.state.watch);
  ok(w && w.s.status === 'pending' && w.s.gsc === '261102041234567' && w.days === 21 && w.due === '2026-11-27', `H status read: pending, GSC, 21 days, due 27 Nov (${JSON.stringify(w && { st: w.s.status, gsc: w.s.gsc, days: w.days, due: w.due })})`);
  ok(w.late > 0 && w.owed > 0, `H late ${w.late} working days, about ₹${w.owed} owed`);
  await p.screenshot({ path: `${out}/e2e-H1-watch.png` });
  await say(p, 'ಹೌದು', 600);
  const letters = await (await root()).evaluate((r) => [...r.querySelectorAll('.letter pre')].map((x) => x.textContent));
  ok(letters.length === 2 && letters.every((t) => t.includes('261102041234567')), 'H claim + RTI letters drafted with the GSC number');
  ok(await (await root()).evaluate((r) => Boolean(r.querySelector('.warn'))), 'H false-complaint warning shown');
  ok(await p.evaluate(() => !document.querySelector('form')), 'H nothing submitted (no form on the page)');
  await p.screenshot({ path: `${out}/e2e-H2-letters.png` });
  ok(p.errors.length === 0, `H no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// I. PDF Help: spots found and explained, saved name offered, two copies built.
{
  const p = await page(`${BASE}/pdf/?browservoice`, 1280);
  await p.evaluate(() => localStorage.setItem('mahiti.profile.v1', JSON.stringify({ consent: true, values: { name: 'Siddamma', district: 'Tumakuru' } })));
  await p.reload();
  await p.waitForFunction(() => window.mahitiPdf);
  await p.click('#sampleForm');
  await p.waitForFunction(() => window.mahitiPdf.st.spots.length > 0, null, { timeout: 20000 });
  const kinds = await p.evaluate(() => window.mahitiPdf.st.spots.map((s) => s.kind));
  ok(kinds.length === 11 && ['signature', 'photo', 'thumb', 'date', 'place'].every((k) => kinds.includes(k)), `I sample form: ${kinds.length} spots incl. signature, photo, thumb, date, place`);
  const nameIdx = await p.evaluate(() => window.mahitiPdf.st.spots.findIndex((s) => s.fieldName === 'applicant_name'));
  await p.evaluate((k) => window.mahitiPdf.go(k), nameIdx);
  await p.waitForTimeout(200);
  ok(await p.isVisible('#offer') && (await p.textContent('#say')).includes('Siddamma'), 'I saved name offered for the name field');
  await p.click('#yes');
  const sigIdx = await p.evaluate(() => window.mahitiPdf.st.spots.findIndex((s) => s.kind === 'signature'));
  await p.evaluate((k) => window.mahitiPdf.go(k), sigIdx);
  await p.waitForTimeout(200);
  ok(/ಸಹಿ/.test(await p.textContent('#say')) && !(await p.isVisible('#fill')), 'I signature spot explained, nothing to type there');
  await p.screenshot({ path: `${out}/e2e-I1-pdf.png` });
  const got = await p.evaluate(async () => {
    const clean = await window.mahitiPdf.build(false);
    const guide = await window.mahitiPdf.build(true);
    const doc = await window.PDFLib.PDFDocument.load(clean);
    return { name: doc.getForm().getTextField('applicant_name').getText(), clean: clean.length, guide: guide.length };
  });
  ok(got.name === 'Siddamma' && got.guide > got.clean, `I clean copy has the name; guide copy carries the stamps (${JSON.stringify(got)})`);
  await p.click('#myRti');
  await p.waitForFunction(() => window.mahitiPdf.st.spots.some((s) => s.kind === 'signature'), null, { timeout: 20000 });
  ok(true, 'I Mahiti RTI PDF opens with its signature spot');
  ok(p.errors.length === 0, `I no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// J. Profile: PIN, DigiLocker demo data read back for a yes, encrypted, masked, locked.
{
  const p = await page(`${BASE}/profile/?browservoice`, 520);
  await p.waitForFunction(() => window.mahitiProfile);
  await p.click('#people .btn:last-child');
  await p.fill('#newName', 'Amma');
  await p.fill('#newPin', '4821');
  await p.click('#create');
  await p.waitForFunction(() => !document.getElementById('open').hidden);
  await p.evaluate(() => window.mahitiProfile.takeDigiLocker({ name: 'Siddamma', gender: 'Female', district: 'Tumakuru', aadhaar: '999980187777', annual_income: '180000' }));
  await p.waitForTimeout(2800);
  for (let k = 0; k < 5; k += 1) { await p.waitForFunction(() => !document.getElementById('ask').hidden); const q = await p.textContent('#askQ'); if (k === 3) ok(/7777/.test(q) && !/99998018/.test(q), `J Aadhaar read back by last 4 only (${q})`); await p.click('#askYes'); await p.waitForTimeout(150); }
  await p.waitForTimeout(400);
  const list = await p.textContent('#list');
  ok(/Siddamma/.test(list) && /XXXX XXXX 7777/.test(list) && !/999980187777/.test(list), `J saved list shows masked Aadhaar (${list.slice(0, 80)})`);
  const raw = await p.evaluate(() => new Promise((res) => { const r = indexedDB.open('mahiti-vault', 1); r.onsuccess = () => { const t = r.result.transaction('kv').objectStore('kv').getAll(); t.onsuccess = () => res(JSON.stringify(t.result)); }; }));
  ok(!raw.includes('999980187777') && !raw.includes('Siddamma'), 'J nothing readable in storage (encrypted)');
  await p.click('#lock');
  await p.click('#people .btn:first-child');
  await p.fill('#pin', '0000');
  await p.click('#unlock');
  await p.waitForFunction(() => document.getElementById('msg').textContent.length > 0, null, { timeout: 5000 }).catch(() => {});
  ok(/ತಪ್ಪು/.test(await p.textContent('#msg')), 'J wrong PIN refused');
  await p.fill('#pin', '4821');
  await p.click('#unlock');
  await p.waitForFunction(() => !document.getElementById('open').hidden);
  ok(true, 'J right PIN opens');
  await p.screenshot({ path: `${out}/e2e-J1-profile.png`, fullPage: true });
  ok(p.errors.length === 0, `J no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// K. Sensitive field on a form: PIN, last 4 read back, filled only after yes.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) p.errors.push(m.text()); });
  await p.addInitScript(FAKE);
  await p.goto(`${BASE}/profile/?browservoice`);
  await p.waitForFunction(() => window.mahitiProfile);
  await p.evaluate(async () => { await window.mahitiProfile.vault.create('Amma', '4821'); await window.mahitiProfile.vault.put('aadhaar', '999980187777'); });
  await p.goto(`${BASE}/demo/ration-card-form.html?browservoice`);
  await p.waitForFunction(() => window.mahitiForm);
  await p.evaluate(() => window.mahitiForm.start());
  await p.waitForTimeout(400);
  for (const t of ['ತುಮಕೂರು', 'ಸರಿ', 'ಗುಬ್ಬಿ', 'ಸರಿ', 'ಸಿದ್ದಮ್ಮ', 'ಸರಿ', 'ಹೆಣ್ಣು', 'ಸರಿ']) await say(p, t, 350);
  await p.waitForTimeout(400);
  const q1 = await p.evaluate(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot.querySelector('#question').textContent);
  ok(/PIN/.test(q1), `K Aadhaar field asks for the profile PIN (${q1.slice(0, 60)})`);
  await say(p, '4821', 1500);
  const q2 = await p.evaluate(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot.querySelector('#question').textContent);
  ok(/7777/.test(q2) && !/99998018/.test(q2), `K only the last 4 digits are read back (${q2})`);
  ok((await p.evaluate(() => document.getElementById('f').aadhaar.value)) === '', 'K not filled before the yes');
  await say(p, 'ಹೌದು', 500);
  ok((await p.evaluate(() => document.getElementById('f').aadhaar.value)) === '999980187777', 'K filled after the yes');
  ok(p.errors.length === 0, `K no console errors ${p.errors.join(' | ')}`);
  await ctx.close();
}

// L. Voice-first profile: everything by voice, names by number, numbers checked, change by voice.
{
  const ctx = await browser.newContext({ viewport: { width: 520, height: 900 } });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) p.errors.push(m.text()); });
  await p.route('**/api/name-variants', (r) => r.fulfill({ contentType: 'application/json', body: '{"candidates":[]}' }));
  await p.addInitScript(FAKE);
  await p.goto(`${BASE}/profile/?browservoice`);
  await p.waitForFunction(() => window.mahitiVoiceProfile);
  await p.click('#voiceStart');
  await say(p, 'ಅಂಕಿತ್', 600);
  const cards = await p.$$eval('#vcards .vcard .en', (xs) => xs.map((x) => x.textContent));
  ok(cards.join(',') === 'Ankit,Ankith,Ankita', `L three spellings shown (${cards})`);
  await p.screenshot({ path: `${out}/e2e-L1-names.png` });
  await say(p, 'ಎರಡು', 400);
  await say(p, 'ನಾಲ್ಕು ಎಂಟು ಎರಡು ಒಂದು', 300);
  await say(p, 'ಹೌದು', 1500);
  for (const t of ['ಬೇಡ', 'ಹದಿನೈದು ಆಗಸ್ಟ್ ಸಾವಿರದ ಒಂಬೈನೂರ ಐವತ್ತು', 'ಹೌದು', 'ಪುರುಷ', 'ಗುಬ್ಬಿ ತುಮಕೂರು', 'ಹೌದು', 'ಒಂಬತ್ತು ಒಂಬತ್ತು ಒಂಬತ್ತು ಒಂಬತ್ತು ಎಂಟು ಸೊನ್ನೆ']) await say(p, t, 350);
  ok(/ಇನ್ನೂ 6 ಅಂಕೆ/.test(await p.textContent('#vq')) && /9999 80/.test(await p.textContent('#vread')), 'L Aadhaar: shows what it has so far and asks only for the 6 missing digits');
  for (const t of ['ಒಂದು ಎಂಟು ಏಳು ಏಳು ಏಳು ಏಳು', 'ಹೌದು', 'ಬೇಡ', 'ಬೇಡ', 'ಬೇಡ', 'ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ನಾಲ್ಕು ಐದು ಎರಡು ಒಂದು', 'ಹೌದು', 'ಎಸ್ ಬಿ ಐ ಎನ್ ಸೊನ್ನೆ ಸೊನ್ನೆ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು']) await say(p, t, 350);
  ok(/State Bank of India/.test(await p.textContent('#vq')), 'L IFSC: bank named offline');
  for (const t of ['ಹೌದು', 'ಒಂಬತ್ತು ಎಂಟು ನಾಲ್ಕು ಐದು ಸೊನ್ನೆ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು', 'ಹೌದು']) await say(p, t, 400);
  await p.waitForFunction(() => !document.getElementById('summary').hidden, null, { timeout: 8000 }).catch(() => {});
  const sum = await p.textContent('#sumList');
  ok(/Ankith/.test(sum) && /15-08-1950/.test(sum) && /XXXX XXXX 7777/.test(sum) && /•••• 4521/.test(sum) && /SBIN0012345/.test(sum) && /2345/.test(sum) && !/999980187777|9845012345/.test(sum), `L summary in large print, sensitive numbers masked (${sum.slice(0, 140)})`);
  await p.screenshot({ path: `${out}/e2e-L2-summary.png`, fullPage: true });
  await p.click('#sumListen');
  for (const t of ['ವಿಳಾಸ ಬದಲಿಸಿ', 'ಹೊಸಹಳ್ಳಿ ಗುಬ್ಬಿ', 'ಹೌದು']) await say(p, t, 400);
  await p.waitForFunction(() => !document.getElementById('summary').hidden, null, { timeout: 8000 }).catch(() => {});
  ok(/ಹೊಸಹಳ್ಳಿ ಗುಬ್ಬಿ/.test(await p.textContent('#sumList')), 'L address changed by voice from the summary');
  const raw = await p.evaluate(() => new Promise((res) => { const r = indexedDB.open('mahiti-vault', 1); r.onsuccess = () => { const t = r.result.transaction('kv').objectStore('kv').getAll(); t.onsuccess = () => res(JSON.stringify(t.result)); }; }));
  // Only the person's label (to pick who is using a shared phone) is readable; every detail is encrypted.
  ok(!/999980187777|123456784521|9845012345|1950-08-15|ಗುಬ್ಬಿ/.test(raw), 'L details stored encrypted');
  ok(p.errors.length === 0, `L no console errors ${p.errors.join(' | ')}`);
  await ctx.close();
}

// M. Second listening layer (server mocked): differ -> choose, agree -> checked twice, off with ?ears=chrome.
for (const mode of ['differ', 'agree', 'off']) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  let earsCalls = 0;
  await p.route('**/api/health', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true,"llm":false,"speech":false,"ears":true}' }));
  await p.route('**/api/ears**', (r) => { earsCalls += 1; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ text: mode === 'agree' ? 'Siddamma' : 'Siddappa', prompt: 'A person saying their own name in Kannada.' }) }); });
  await p.addInitScript(FAKE);
  await p.addInitScript(() => { window.__fakeEarsClip = true; });
  await p.goto(`${BASE}/?browservoice${mode === 'off' ? '&ears=chrome' : ''}`);
  await p.waitForTimeout(300);
  await p.click('#rtiTile');
  await p.waitForTimeout(200);
  for (const t of ['ನನ್ನ ಪಿಂಚಣಿ ನಿಂತಿದೆ', 'ಗುಬ್ಬಿ ತಾಲ್ಲೂಕು']) await say(p, t, 400);
  // place answer was checked too (mocked text differs from it): pick the one Chrome heard
  if (mode !== 'off') { await p.waitForFunction(() => window.mahiti.app.earsChoice || window.mahiti.app.state.stage !== 'ask_place', null, { timeout: 5000 }); if (await p.evaluate(() => Boolean(window.mahiti.app.earsChoice))) await say(p, 'ಒಂದು', 400); }
  for (const t of ['ಹೌದು', '2026', 'ಸಿದ್ದಮ್ಮ']) await say(p, t, 450);
  await p.waitForTimeout(400);
  if (mode === 'differ') {
    const choice = await p.evaluate(() => window.mahiti.app.earsChoice);
    ok(Array.isArray(choice) && choice[1] === 'Siddappa', `M differ: both names offered (${choice})`);
    ok((await p.locator('#choices .btn').count()) === 2, 'M differ: two choice buttons, no guessing');
    await say(p, 'ಎರಡು', 500);
    ok((await p.evaluate(() => window.mahiti.app.state.data.name)) === 'Siddappa', 'M differ: the chosen one is used');
  } else if (mode === 'agree') {
    ok((await p.evaluate(() => window.mahiti.app.state.data.name)) === 'ಸಿದ್ದಮ್ಮ' && /checked twice/.test(await p.textContent('#heard')), 'M agree: accepted with ✓ checked twice');
  } else {
    ok(earsCalls === 0 && (await p.evaluate(() => window.mahiti.app.state.data.name)) === 'ಸಿದ್ದಮ್ಮ', 'M ?ears=chrome: no second-layer call, Chrome only');
  }
  ok(p.errors.length === 0, `M ${mode} no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// N. Demo profile -> any need by voice -> department, documents, can-apply-alone -> open site -> Recent -> resume.
{
  const p = await browser.newPage({ viewport: { width: 1280, height: 844 } });
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  const NEED = { id: 'need_gruha_lakshmi', kind: 'service', lang: 'kn', name_en: 'Gruha Lakshmi', name_text: 'ಗೃಹಲಕ್ಷ್ಮಿ ಯೋಜನೆ',
    department: { text: 'ಮಹಿಳಾ ಮತ್ತು ಮಕ್ಕಳ ಅಭಿವೃದ್ಧಿ ಇಲಾಖೆ', en: 'Women and Child Development', from: 'model', verified: false, value: 'x' },
    apply_alone: 'no', portal: { value: 'ಗ್ರಾಮ ಒನ್', where_kn: 'ಗ್ರಾಮ ಒನ್', official_url: 'https://sevasindhugs.karnataka.gov.in', from: 'model', verified: false },
    fee: null, time: null, documents: { value: ['ಆಧಾರ್', 'ಪಡಿತರ ಚೀಟಿ'], value_kn: ['ಆಧಾರ್', 'ಪಡಿತರ ಚೀಟಿ'], value_list: ['ಆಧಾರ್', 'ಪಡಿತರ ಚೀಟಿ'], from: 'model', verified: false }, sources: [] };
  let needCalls = 0;
  await p.route('**/api/need', (r) => { needCalls += 1; r.fulfill({ contentType: 'application/json', body: JSON.stringify(NEED) }); });
  await p.addInitScript(FAKE);
  await p.goto(`${BASE}/profile/?browservoice`);
  await p.click('#demoFill');
  await p.waitForURL(/from=profile/, { timeout: 8000 });
  await p.waitForTimeout(600);
  ok(/Siddamma/.test(await p.evaluate(() => localStorage.getItem('mahiti.profile.v1'))), 'N demo profile made and went to the main app');
  await p.evaluate(() => localStorage.removeItem('mahiti.recent.v1'));
  await p.click('#rtiTile');
  await p.waitForTimeout(600);
  await say(p, 'ನನಗೆ ಗೃಹಲಕ್ಷ್ಮಿ ಅರ್ಜಿ ಹಾಕಬೇಕು', 1500);
  const body = await p.textContent('#gBody');
  ok(needCalls === 1 && /ಮಹಿಳಾ ಮತ್ತು ಮಕ್ಕಳ/.test(body) && /ಗ್ರಾಮ ಒನ್/.test(body), 'N need answered: department and cannot-apply-alone shown, never asked which department');
  ok(/ಖಚಿತಪಡಿಸಿ/.test(body), 'N AI facts marked please confirm');
  const spokenN = await p.textContent('#log');
  ok(/ಸರಿ, ಗೃಹಲಕ್ಷ್ಮಿ/.test(spokenN) && /2 ದಾಖಲೆಗಳು ಬೇಕು/.test(spokenN) && /ಸಿದ್ಧವಿದೆಯೇ/.test(spokenN) && !/ಆಧಾರ್, ಪಡಿತರ/.test(spokenN), 'N acknowledges, says the document count (list on screen), asks "are they ready?"');
  ok(await p.isVisible('#readyYes') && await p.isVisible('#readyNo') && !/ಮುಂದೆ/.test(body), 'N big yes/no buttons, no next-next document stepping');
  await shot(p, 'N-need');
  await say(p, 'ಇಲ್ಲ', 600);
  ok(/ಸಿದ್ಧ ಮಾಡಿಕೊಂಡು ಬನ್ನಿ/.test(await p.textContent('#log')), 'N not ready: "get them ready and come back"');
  await p.goto(`${BASE}/?browservoice`);
  await p.waitForTimeout(400);
  ok(/ಗೃಹಲಕ್ಷ್ಮಿ/.test(await p.textContent('#recent')), 'N Recent shows the service with its step');
  await p.click('#recent .recent-item');
  await p.waitForTimeout(500);
  ok(/ಮತ್ತೆ ಸ್ವಾಗತ/.test(await p.textContent('#log')) && await p.isVisible('#readyYes'), 'N coming back: "welcome back, are the documents ready now?" with yes/no');
  await say(p, 'ಇಲ್ಲ', 600);
  ok(/ಸಿದ್ಧ ಮಾಡಿಕೊಂಡು ಬನ್ನಿ/.test(await p.textContent('#log')), 'N still not ready: asked to come back');
  ok(p.errors.length === 0, `N no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// O. Village lookup: a spoken village -> 3 cards (GP, taluk, district) -> pick -> the Grama Panchayat office.
{
  const p = await page(`${BASE}/?browservoice`);
  await p.click('#rtiTile');
  await p.waitForTimeout(200);
  await say(p, 'ನಮ್ಮ ಊರಿನ ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು ಬೇಕು');
  ok((await st(p)).stage === 'ask_place', 'O road question -> asks place');
  await say(p, 'ನಿಟ್ಟೂರು ಗುಬ್ಬಿ', 1200);
  const cards = await p.$$eval('#choices .btn', (b) => b.map((x) => x.textContent));
  ok(cards.length >= 2 && /Nittur, Nittur ಗ್ರಾಮ ಪಂಚಾಯಿತಿ, Gubbi ತಾಲ್ಲೂಕು, Tumakuru ಜಿಲ್ಲೆ/.test(cards[0]), `O village cards with GP/taluk/district (${cards[0]})`);
  await shot(p, 'O-village');
  await say(p, 'ಒಂದು', 600);
  ok((await st(p)).stage === 'confirm_place' && /Nittur/.test((await st(p)).place), 'O picked village read back for ಸರಿನಾ');
  await say(p, 'ಹೌದು', 600);
  for (const t of ['ಮಾರ್ಚ್ 2026 ರಿಂದ', 'ಸಿದ್ದಮ್ಮ', 'ನಿಟ್ಟೂರು ಗುಬ್ಬಿ']) await say(p, t);
  await p.click('#choices .btn:nth-child(2)').catch(() => {});
  await p.waitForTimeout(400);
  const s = await st(p);
  ok(s.office === 'gram_panchayat', `O office from the village: Grama Panchayat (${s.office})`);
  ok(p.errors.length === 0, `O no console errors ${p.errors.join(' | ')}`);
  await p.close();
}

// P. THE DEMO JOURNEY (income certificate), one go: demo profile -> need by voice -> open demo site ->
//    extension greets + fills (PIN + ಹೌದು for Aadhaar) -> person submits -> acknowledgement PDF -> PDF Help ->
//    Recent -> jump ahead -> Watch -> claim drafted; the six ticks fill across tabs.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  await ctx.addInitScript(FAKE);
  const errs = [];
  const watchErr = (p) => { p.on('pageerror', (e) => errs.push(`${p.url().split('?')[0]}: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(`${p.url().split('?')[0]}: ${m.text()}`); }); return p; };
  const p = watchErr(await ctx.newPage());
  const ticks = async (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem('mahiti.demo.ticks.v1') || '{}'));
  const t0 = Date.now();
  // One address only: localhost:3000. A new visitor is welcomed (sign up or log in).
  await p.addInitScript(() => { window.__mahitiWelcome = true; });
  await p.goto(`${BASE}/?browservoice`);
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await p.reload();
  await p.waitForTimeout(600);
  ok(await p.isVisible('#screen-welcome.active') && /ಮಾಹಿತಿಗೆ ಸ್ವಾಗತ/.test(await p.textContent('#log')) && !(await p.isVisible('#rtiTile')), 'P0 first visit: "Welcome to Mahiti" spoken, new profile / log in, no RTI screen');
  await p.click('#wNew');
  await p.waitForURL(/\/profile\//);
  await p.click('#demoFill');
  await p.waitForURL(/from=profile/, { timeout: 10000 });
  await p.waitForTimeout(700);
  ok((await ticks(p)).profile && await p.isVisible('#mticks') && /Siddamma/.test(await p.textContent('#profileBtn')), 'P1 demo profile -> back to Mahiti, Profile ticked, icon shows Siddamma');
  ok(await p.isVisible('#screen-talk.active') && /ಸರ್ಕಾರದಿಂದ ನಿಮಗೆ ಏನು ಬೇಕು/.test(await p.textContent('#log')), 'P1 Mahiti asks at once: what do you need from the government?');
  await p.waitForTimeout(300);
  await say(p, 'ನನಗೆ ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ ಬೇಕು', 200);
  const firstLine = await p.textContent('#log');
  await p.waitForFunction(() => document.querySelector('#screen-guide.active #gBody .g-cards'), null, { timeout: 25000 });
  const body = await p.textContent('#gBody');
  ok(/ಸ್ವಲ್ಪ ಕಾಯಿರಿ/.test(firstLine) && /ಕಂದಾಯ/.test(body) && /21/.test(body) && /ಹೌದು, ಆನ್‌ಲೈನ್/.test(body) && /ನಾಡಕಚೇರಿ|ಸೇವಾ ಸಿಂಧು/.test(body), 'P2 please wait -> Revenue dept, Nadakacheri/Seva Sindhu, 21 days, can apply online');
  ok(/ಸರಿ, ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರ. ಇದಕ್ಕೆ ಇಲ್ಲೇ ಅರ್ಜಿ ಹಾಕಬಹುದು/.test(await p.textContent('#log')) && await p.isVisible('#readyYes'), 'P2 "OK, income certificate, you can apply here" + are the documents ready?');
  ok((await ticks(p)).found, 'P2 Found service ticked');
  await p.screenshot({ path: `${out}/e2e-P1-found.png` });
  await say(p, 'ಹೌದು', 200);
  await p.waitForURL(/income-certificate\.html/, { timeout: 15000 });
  const form = p;
  await form.waitForLoadState();
  await form.waitForFunction(() => window.mahitiForm?.state?.intent, null, { timeout: 8000 });
  await form.waitForTimeout(500);
  const greet = await form.evaluate(() => (window.__spoken || []).join(' ') + [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot)?.shadowRoot?.textContent);
  ok(/income-certificate\.html$/.test(form.url().split('?')[0]) && /ಆದಾಯ/.test(greet) && /ಬಂದಿದ್ದೀರಿ/.test(greet), 'P3 demo form opened; Mahiti greets "you came to apply for an income certificate"');
  await form.evaluate(() => window.mahitiForm.start());
  await form.waitForTimeout(400);
  const q = () => form.evaluate(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot)?.shadowRoot.querySelector('#question')?.textContent ?? '');
  let sawPin = false; let saw4 = false;
  for (let i = 0; i < 24; i += 1) {
    const t = await q();
    if (/PIN/.test(t)) { sawPin = true; await say(form, '1234', 1500); continue; }
    if (/7777/.test(t)) saw4 = true;
    const f = await form.evaluate(() => { const x = document.getElementById('f'); return x.aadhaar.value && x.name.value && x.income.value; });
    if (f) break;
    await say(form, 'ಹೌದು', 450);
  }
  const v = await form.evaluate(() => { const f = document.getElementById('f'); return { d: f.district.value, t: f.taluk.value, n: f.name.value, g: f.gender.value, a: f.aadhaar.value, i: f.income.value }; });
  ok(v.d === 'TMK' && v.t === 'Gubbi' && /Siddamma/.test(v.n) && v.g === 'F' && v.i, `P4 filled from the profile (${JSON.stringify(v)})`);
  ok(sawPin && saw4 && v.a === '999980187777', 'P4 Aadhaar only after PIN + last-4 read back + ಹೌದು');
  ok(!(await form.isVisible('#ack')), 'P4 Mahiti did not submit');
  ok((await ticks(form)).filled, 'P4 Filled ticked');
  await form.screenshot({ path: `${out}/e2e-P2-filled.png` });
  await form.click('#submitBtn');
  await form.waitForSelector('#ack:not([hidden])');
  const gsc = (await form.textContent('#gsc')).replace(/\s/g, '');
  ok(/^2612\d{11}$/.test(gsc) && (await ticks(form)).submitted, `P5 person pressed Submit: acknowledgement, GSC ${gsc}, Submitted ticked`);
  const pdfRes = await form.evaluate(async () => { const r = await fetch(document.getElementById('ackPdf').href); return { ok: r.ok, type: r.headers.get('content-type'), n: (await r.arrayBuffer()).byteLength }; });
  ok(pdfRes.ok && pdfRes.type === 'application/pdf' && pdfRes.n > 10000, `P5 acknowledgement PDF (${pdfRes.n} bytes)`);
  await form.screenshot({ path: `${out}/e2e-P3-ack.png` });
  await form.click('#ackHelp');
  await form.waitForURL(/\/pdf\//);
  await form.waitForFunction(() => document.querySelectorAll('.spot, [data-spot]').length > 0 || /ಸಹಿ/.test(document.body.textContent), null, { timeout: 20000 });
  await form.waitForTimeout(800);
  const spots = await form.evaluate(() => document.body.textContent);
  ok(/ಸಹಿ/.test(spots) && /ಭಾವಚಿತ್ರ/.test(spots), 'P6 PDF Help opened the acknowledgement: signature and photo spots');
  const [dl] = await Promise.all([form.waitForEvent('download', { timeout: 10000 }).catch(() => null), form.click('#guideCopy')]);
  ok(dl && (await ticks(form)).pdf, 'P6 guide copy downloaded, PDF ticked');
  await form.screenshot({ path: `${out}/e2e-P4-pdf.png` });
  await p.goto(`${BASE}/?browservoice`);
  await p.waitForTimeout(500);
  const rec = await p.textContent('#recent');
  ok(rec.includes(gsc) && /ಸಲ್ಲಿಸಲಾಗಿದೆ/.test(rec), `P7 Recent: income certificate, submitted, GSC ${gsc}`);
  const [st] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }), p.click('#recent button:has-text("DEMO")')]);
  watchErr(st);
  await st.waitForFunction(() => window.mahitiForm?.state?.watch, null, { timeout: 20000 });
  const w = await st.evaluate(() => window.mahitiForm.state.watch);
  ok(w.s.gsc === gsc && w.late > 0 && w.owed > 0, `P8 Watch reads this application: ${w.late} working days late, about ₹${w.owed}`);
  await st.waitForTimeout(300);
  await say(st, 'ಹೌದು', 800);
  const letters = await st.evaluate(() => [...[...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot.querySelectorAll('.letter pre')].map((x) => x.textContent));
  ok(letters.length >= 1 && letters[0].includes(gsc), 'P8 ಹೌದು -> compensation claim drafted with the GSC');
  await st.screenshot({ path: `${out}/e2e-P5-watch.png` });
  await p.waitForTimeout(400);
  const all = await ticks(p);
  const onBar = await p.$$eval('#mticks .t.on', (x) => x.length);
  ok(['profile', 'found', 'filled', 'submitted', 'pdf', 'followup'].every((k) => all[k]) && onBar === 6, `P9 all six ticks on the app's bar (${onBar}/6), run took ${((Date.now() - t0) / 1000).toFixed(0)} s scripted`);
  await p.screenshot({ path: `${out}/e2e-P6-ticks.png` });
  // Run it again without any reset URL: profile icon -> demo data -> fresh ticks.
  await p.click('#profileBtn');
  await p.waitForURL(/\/profile\//);
  await p.click('#demoFill');
  await p.waitForURL(/from=profile/, { timeout: 10000 });
  await p.waitForTimeout(500);
  const again = await ticks(p);
  ok(again.profile && !again.found && !again.followup && !/GSC/.test(await p.textContent('#recent')), 'P10 rerun from the profile icon: ticks and Recent start fresh');
  ok(errs.length === 0, `P no console errors ${errs.join(' | ')}`);
  await ctx.close();
}

// Q. The same journey in ENGLISH, end to end: the choice stays English on every page.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  await ctx.addInitScript(FAKE);
  const errs = [];
  const watchErr = (pg) => { pg.on('pageerror', (e) => errs.push(`${pg.url().split('?')[0]}: ${e}`)); pg.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(`${pg.url().split('?')[0]}: ${m.text()}`); }); return pg; };
  const p = watchErr(await ctx.newPage());
  const kn = (t) => /[ಀ-೿]/.test(t);
  await p.addInitScript(() => { window.__mahitiWelcome = true; });
  await p.goto(`${BASE}/?browservoice`);
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await p.reload();
  await p.waitForTimeout(500);
  await p.click('[data-setlang="en"]');
  await p.waitForTimeout(400);
  const w = await p.textContent('#screen-welcome');
  ok(/Welcome to Mahiti/.test(w) && !kn(w) && (await p.textContent('#homeBtn')) === 'Mahiti' && /Welcome to Mahiti/.test(await p.textContent('#log')), 'Q0 English welcome: all English, logo says Mahiti, welcome spoken in English');
  await p.click('#wNew');
  await p.waitForURL(/\/profile\//);
  await p.waitForTimeout(300);
  const prof = await p.evaluate(() => document.querySelector('main').innerText);
  ok(/Fill with demo data/.test(prof) && /Tell us once/.test(prof) && (await p.textContent('.brand')) === 'Mahiti', 'Q1 profile page stays English');
  await p.click('#demoFill');
  await p.waitForURL(/from=profile/, { timeout: 10000 });
  await p.waitForTimeout(700);
  ok(/What do you need from the government/.test(await p.textContent('#log')) && (await p.textContent('#homeBtn')) === 'Mahiti', 'Q2 back in Mahiti, asks in English: what do you need?');
  await say(p, 'I need an income certificate', 200);
  await p.waitForFunction(() => document.querySelector('#screen-guide.active #gBody .g-cards'), null, { timeout: 25000 });
  const ans = await p.textContent('#log');
  const body = await p.textContent('#gBody');
  ok(/Please wait/.test(ans) && /OK, Income certificate/i.test(ans) && /apply for it right here/.test(ans) && /Do you have these documents ready/.test(ans), 'Q3 English answer: please wait, OK income certificate, apply here, documents ready?');
  ok(/Revenue/.test(body) && /21/.test(body) && /Documents needed/.test(body) && /Yes, ready/.test(body), `Q3 English card: Revenue, 21 days, documents list, yes/no`);
  await p.screenshot({ path: `${out}/e2e-Q1-answer.png` });
  await say(p, 'yes', 200);
  await p.waitForURL(/income-certificate\.html/, { timeout: 15000 });
  await p.waitForFunction(() => window.mahitiForm?.state?.intent, null, { timeout: 8000 });
  await p.waitForTimeout(500);
  const greet = await p.evaluate(() => (window.__spoken || []).join(' ') + [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot)?.shadowRoot?.textContent);
  ok(/You came to apply for/.test(greet), 'Q4 form helper greets in English');
  await p.evaluate(() => window.mahitiForm.start());
  await p.waitForTimeout(400);
  const q = () => p.evaluate(() => [...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot)?.shadowRoot.querySelector('#question')?.textContent ?? '');
  for (let i = 0; i < 24; i += 1) {
    const t = await q();
    if (/PIN/.test(t)) { await say(p, '1234', 1500); continue; }
    if (await p.evaluate(() => { const x = document.getElementById('f'); return x.aadhaar.value && x.name.value && x.income.value; })) break;
    await say(p, 'yes', 450);
  }
  const v = await p.evaluate(() => { const f = document.getElementById('f'); return { d: f.district.value, n: f.name.value, a: f.aadhaar.value, i: f.income.value }; });
  ok(v.d === 'TMK' && /Siddamma/.test(v.n) && v.a === '999980187777' && v.i, `Q5 filled in English, Aadhaar after PIN (${JSON.stringify(v)})`);
  await p.click('#submitBtn');
  await p.waitForSelector('#ack:not([hidden])');
  const gsc = (await p.textContent('#gsc')).replace(/\s/g, '');
  await p.click('#ackHelp');
  await p.waitForURL(/\/pdf\//);
  await p.waitForFunction(() => /Field to fill|Signature|Photo|places to fill/.test(document.body.textContent), null, { timeout: 20000 });
  await p.waitForTimeout(600);
  const pdfTxt = await p.evaluate(() => document.querySelector('main').innerText);
  ok(/Guide copy/.test(pdfTxt) && /Field to fill|Signature|Photo/.test(pdfTxt) && (await p.textContent('.brand')) === 'Mahiti', 'Q6 PDF Help in English');
  await p.goto(`${BASE}/?browservoice`);
  await p.waitForTimeout(500);
  const rec = await p.textContent('#recent');
  ok(rec.includes(gsc) && /Submitted/.test(rec) && !kn(rec), `Q7 Recent in English: Income certificate, Submitted, GSC`);
  const [st] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }), p.click('#recent button:has-text("DEMO")')]);
  watchErr(st);
  await st.waitForFunction(() => window.mahitiForm?.state?.watch, null, { timeout: 20000 });
  await st.waitForTimeout(300);
  await say(st, 'yes', 800);
  const letters = await st.evaluate(() => [...[...document.querySelectorAll('[data-mahiti-ui]')].find((x) => x.shadowRoot).shadowRoot.querySelectorAll('.letter pre')].map((x) => x.textContent));
  ok(letters.length >= 1 && /Claim for compensation/.test(letters[0]) && letters[0].includes(gsc), 'Q8 Watch in English: compensation claim drafted');
  ok(errs.length === 0, `Q no console errors ${errs.join(' | ')}`);
  await ctx.close();
}

await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
process.exit(fails.length ? 1 : 0);
