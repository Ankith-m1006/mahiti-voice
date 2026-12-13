// PDF Help: open a form, find every place to act on, explain each one in
// Kannada by voice, fill typed fields from saved answers after a yes, and
// make a guide copy (stamped) and a clean copy to submit. Never signs.

import * as pdfjsLib from '/vendor/pdfjs/pdf.min.mjs';
import { findSpots, SAY_KN as SAY_KN0, STAMP_KN as STAMP_KN0, SAY_EN, STAMP_EN } from '/pdf/spots.js';
// One language for all of Mahiti's pages (chosen in the app).
const EN = (() => { try { return localStorage.getItem('mahiti.lang') === 'en'; } catch { return false; } })();
const SAY_KN = EN ? SAY_EN : SAY_KN0;
const STAMP_KN = EN ? STAMP_EN : STAMP_KN0;
const TX = (kn, en) => (EN ? en : kn);
import { withIcon } from '/shared/icons.js';
import { mountTicks, tick } from '/shared/ticks.js';
mountTicks();

pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
const $ = (id) => document.getElementById(id);
const st = { bytes: null, pdf: null, pages: [], spots: [], i: 0, values: {}, profile: null, audio: null };

const KIND_TITLE = EN ? { field: 'Field to fill', signature: 'Signature', photo: 'Photo', thumb: 'Thumb impression', date: 'Date', place: 'Place' } : { field: 'ಬರೆಯುವ ಜಾಗ', signature: 'ಸಹಿ', photo: 'ಭಾವಚಿತ್ರ', thumb: 'ಹೆಬ್ಬೆರಳಿನ ಗುರುತು', date: 'ದಿನಾಂಕ', place: 'ಸ್ಥಳ' };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

function loadProfile() {
  try { const p = JSON.parse(localStorage.getItem('mahiti.profile.v1') || 'null'); return p?.consent ? p.values ?? {} : {}; } catch { return {}; }
}

// ---------- voice: Sarvam/VerbX through the server, browser voice as backup
async function speak(text) {
  try { st.audio?.pause(); speechSynthesis?.cancel(); } catch { /* ignore */ }
  if (new URLSearchParams(location.search).has('browservoice')) return browserSpeak(text);
  try {
    const res = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang: EN ? 'en' : 'kn' }) });
    if (!res.ok) throw new Error();
    const url = URL.createObjectURL(await res.blob());
    st.audio = new Audio(url);
    await st.audio.play();
  } catch { browserSpeak(text); }
}
function browserSpeak(text) {
  try {
    const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(EN ? 'en' : 'kn'));
    if (!v) return;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; window.__pdfUtter = u;
    speechSynthesis.speak(u);
  } catch { /* text is on screen */ }
}

function listenOnce() {
  if (!SR) return;
  const rec = new SR();
  rec.lang = EN ? 'en-IN' : 'kn-IN';
  rec.maxAlternatives = 3;
  withIcon($('talk'), 'mic', TX('ಕೇಳುತ್ತಿದೆ…', 'Listening…'));
  rec.onresult = (e) => { command(Array.from(e.results[0]).map((a) => a.transcript).join(' ')); };
  rec.onend = () => { withIcon($('talk'), 'mic', TX('ಮಾತನಾಡಿ', 'Speak')); };
  try { rec.start(); } catch { /* ignore */ }
}
function command(t) {
  if (/ಮುಂದೆ|ಮುಂದಿನ|next|ಸರಿ/i.test(t)) return go(st.i + 1);
  if (/ಹಿಂದೆ|back|previous/i.test(t)) return go(st.i - 1);
  if (/ಹೌದು|yes|ಹಾಕಿ/i.test(t) && !$('offer').hidden) return acceptOffer();
  if (/ಬೇಡ|ಇಲ್ಲ|no/i.test(t) && !$('offer').hidden) return go(st.i + 1);
  if (/ಮತ್ತೆ|again|repeat/i.test(t)) return go(st.i);
}

// ---------- open a PDF
async function openBytes(bytes, name = 'form.pdf') {
  st.bytes = bytes;
  st.name = name.replace(/\.pdf$/i, '');
  st.values = {};
  st.profile = loadProfile();
  st.pdf = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
  const widgets = []; const items = [];
  const box = $('pages');
  box.innerHTML = '';
  st.pages = [];
  for (let n = 1; n <= st.pdf.numPages; n += 1) {
    const pg = await st.pdf.getPage(n);
    const vp1 = pg.getViewport({ scale: 1 });
    const scale = Math.min(2, Math.max(1, (box.clientWidth || 760) / vp1.width)) * (window.devicePixelRatio > 1 ? 1.5 : 1);
    const vp = pg.getViewport({ scale });
    const wrap = document.createElement('div');
    wrap.className = 'ph-page';
    const canvas = document.createElement('canvas');
    canvas.width = vp.width; canvas.height = vp.height;
    wrap.appendChild(canvas);
    box.appendChild(wrap);
    await pg.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    st.pages.push({ wrap, w: vp1.width, h: vp1.height });
    for (const a of await pg.getAnnotations()) if (a.subtype === 'Widget' && a.fieldName && a.fieldType === 'Tx') widgets.push({ name: a.fieldName, rect: a.rect, page: n });
    for (const it of (await pg.getTextContent()).items) if (it.str?.trim()) items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: it.height, page: n });
  }
  st.spots = findSpots({ widgets, items });
  drawSpots();
  $('card').hidden = !st.spots.length;
  $('out').hidden = false;
  if (!st.spots.length) { $('say').textContent = ''; speak(TX('ಈ ಪತ್ರದಲ್ಲಿ ತುಂಬಬೇಕಾದ ಜಾಗ ಸಿಗಲಿಲ್ಲ.', 'I could not find any place to fill in this form.')); return; }
  speak(TX(`ಈ ಪತ್ರದಲ್ಲಿ ${st.spots.length} ಜಾಗಗಳಿವೆ. ಒಂದೊಂದಾಗಿ ತೋರಿಸುತ್ತೇನೆ.`, `This form has ${st.spots.length} places to fill. I will show them one by one.`));
  setTimeout(() => go(0), 2600);
}

function drawSpots() {
  for (const p of st.pages) p.wrap.querySelectorAll('.spot').forEach((s) => s.remove());
  st.spots.forEach((s, k) => {
    const p = st.pages[s.page - 1];
    const [x1, y1, x2, y2] = s.rect;
    const el = document.createElement('div');
    el.className = `spot${k === st.i ? ' now' : ''}${st.values[s.id] ? ' filled' : ''}`;
    Object.assign(el.style, { left: `${(x1 / p.w) * 100}%`, top: `${((p.h - y2) / p.h) * 100}%`, width: `${((x2 - x1) / p.w) * 100}%`, height: `${((y2 - y1) / p.h) * 100}%` });
    el.innerHTML = `<span class="n">${s.id}</span>`;
    el.addEventListener('click', () => go(k));
    p.wrap.appendChild(el);
  });
}

function sayFor(s) {
  const base = (SAY_KN[s.kind] ?? SAY_KN.field).replace('{label}', s.label || TX('ಈ ಜಾಗ', 'This field'));
  return base;
}

function go(k) {
  if (!st.spots.length) return;
  if (k >= st.spots.length) { finish(); return; }
  st.i = Math.max(0, Math.min(st.spots.length - 1, k));
  const s = st.spots[st.i];
  drawSpots();
  st.pages[s.page - 1].wrap.querySelector('.spot.now')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  $('step').textContent = `${st.i + 1} / ${st.spots.length}`;
  $('title').textContent = `${KIND_TITLE[s.kind] ?? ''}${s.label && s.kind === 'field' ? ` · ${s.label}` : ''}`;
  let line = sayFor(s);
  const fillable = Boolean(s.fieldName || s.kind === 'field');
  $('fill').hidden = !fillable;
  $('fillIn').value = st.values[s.id] ?? '';
  const saved = s.profileKey ? st.profile?.[s.profileKey] : null;
  $('offer').hidden = !(fillable && saved && !st.values[s.id]);
  if (!$('offer').hidden) { line += TX(` ನೀವು ಹಿಂದೆ ಹೇಳಿದ್ದು: ${saved}. ಹಾಕಲೇ?`, ` You told me before: ${saved}. Shall I put it in?`); st.offer = String(saved); }
  $('say').textContent = line;
  speak(line);
}

function acceptOffer() {
  const s = st.spots[st.i];
  st.values[s.id] = st.offer;
  $('fillIn').value = st.offer;
  $('offer').hidden = true;
  drawSpots();
  speak(TX(`${st.offer} ಹಾಕಿದೆ.`, `Filled in ${st.offer}.`));
}

// ---------- copies
function stampImage(text) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = '600 44px "Noto Sans Kannada", "Kannada Sangam MN", sans-serif';
  const w = Math.ceil(ctx.measureText(text).width) + 36;
  c.width = w; c.height = 68;
  ctx.fillStyle = '#2f5bff';
  ctx.beginPath(); ctx.roundRect(0, 0, w, 68, 16); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '600 44px "Noto Sans Kannada", "Kannada Sangam MN", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 18, 36);
  return { url: c.toDataURL('image/png'), w, h: 68 };
}

async function build(guide) {
  const { PDFDocument, rgb, StandardFonts } = window.PDFLib;
  const doc = await PDFDocument.load(st.bytes.slice());
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  let form = null;
  try { form = doc.getForm(); } catch { form = null; }
  for (const s of st.spots) {
    const v = st.values[s.id];
    if (!v) continue;
    const latin = /^[\x20-\x7e]+$/.test(v);
    if (s.fieldName && form) {
      try { const f = form.getTextField(s.fieldName); if (latin) { f.setText(v); continue; } } catch { /* fall through to drawing */ }
    }
    if (latin) pages[s.page - 1].drawText(v, { x: s.rect[0] + 3, y: s.rect[1] + 4, size: 10, font, color: rgb(0.07, 0.07, 0.08) });
  }
  if (form) { try { form.updateFieldAppearances(font); } catch { /* ignore */ } }
  if (guide) {
    for (const s of st.spots) {
      const pg = pages[s.page - 1];
      const [x1, y1, x2, y2] = s.rect;
      const special = Boolean(STAMP_KN[s.kind]);
      pg.drawRectangle({ x: x1, y: y1, width: x2 - x1, height: y2 - y1, borderColor: rgb(0.18, 0.36, 1), borderWidth: special ? 1.6 : 0.8, borderDashArray: [4, 3], opacity: 0 });
      pg.drawCircle({ x: x1, y: y2, size: 7, color: rgb(0.18, 0.36, 1) });
      pg.drawText(String(s.id), { x: x1 - (s.id > 9 ? 4.5 : 2.5), y: y2 - 3, size: 7.5, font, color: rgb(1, 1, 1) });
      if (special) {
        const img = stampImage(STAMP_KN[s.kind]);
        const png = await doc.embedPng(img.url);
        const h = 14; const w = (img.w / img.h) * h;
        let x = s.kind === 'signature' || s.kind === 'date' || s.kind === 'place' ? x1 - w - 6 : x1;
        let y = s.kind === 'signature' || s.kind === 'date' || s.kind === 'place' ? (y1 + y2) / 2 - h / 2 : y2 + 3;
        if (x < 6) { x = x1; y = y2 + 3; }
        pg.drawImage(png, { x, y, width: w, height: h });
      }
    }
  }
  return doc.save();
}

async function download(guide) {
  const bytes = await build(guide);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${st.name}-${guide ? 'guide' : 'clean'}.pdf`;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  window.mahitiPdf.lastBuilt = { guide, size: bytes.length };
}

// ---------- wiring
$('file').addEventListener('change', async (e) => { const f = e.target.files?.[0]; if (f) openBytes(new Uint8Array(await f.arrayBuffer()), f.name); });
$('sampleForm').addEventListener('click', async () => openBytes(new Uint8Array(await (await fetch('/demo/sample-application.pdf')).arrayBuffer()), 'sample-application.pdf'));
$('myRti').addEventListener('click', async () => {
  let draft = null;
  try { draft = JSON.parse(localStorage.getItem('mahiti.requests.v1') || '[]')[0]?.draft ?? null; } catch { draft = null; }
  if (!draft) {
    const r = await fetch('/api/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang: 'kn', question: 'ನಮ್ಮ ವಾರ್ಡ್ 14 ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು ಬೇಕು', place: 'ವಾರ್ಡ್ 14, ತುಮಕೂರು', period: 'ಮಾರ್ಚ್ 2026 ರಿಂದ', name: 'ಸಿದ್ದಮ್ಮ', address: 'ಗುಬ್ಬಿ ರಸ್ತೆ, ತುಮಕೂರು', bpl: false }) });
    draft = (await r.json()).draft;
  }
  const pdf = await fetch('/api/pdf', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ draft }) });
  openBytes(new Uint8Array(await pdf.arrayBuffer()), 'my-rti.pdf');
});
$('next').addEventListener('click', () => go(st.i + 1));
$('prev').addEventListener('click', () => go(st.i - 1));
$('talk').addEventListener('click', listenOnce);
$('yes').addEventListener('click', acceptOffer);
$('no').addEventListener('click', () => go(st.i + 1));
$('fillBtn').addEventListener('click', () => { const v = $('fillIn').value.trim(); if (!v) return; st.values[st.spots[st.i].id] = v; drawSpots(); go(st.i + 1); });
$('guideCopy').addEventListener('click', () => { tick('pdf'); download(true); });
$('cleanCopy').addEventListener('click', () => download(false));

// Opened from the extension (?src=) or from "Open with" (installed app).
const src = new URLSearchParams(location.search).get('src');
if (src) fetch(src).then((r) => r.arrayBuffer()).then((b) => openBytes(new Uint8Array(b), src.split('/').pop() || 'form.pdf')).catch(() => {});
if ('launchQueue' in window) {
  window.launchQueue.setConsumer(async (params) => {
    const h = params.files?.[0];
    if (h) { const f = await h.getFile(); openBytes(new Uint8Array(await f.arrayBuffer()), f.name); }
  });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/pdf/sw.js', { scope: '/pdf/' }).catch(() => {});

window.mahitiPdf = { st, openBytes, go, build, command, acceptOffer };

// English page text when Mahiti is in English.
if (EN) {
  const set = (sel, text) => { const el = document.querySelector(sel); if (el) { const ic = el.querySelector('svg'); el.textContent = text; if (ic) el.prepend(ic, ' '); } };
  document.querySelector('.brand').textContent = 'Mahiti';
  set('header .label', 'PDF HELP');
  set('main h1', 'Understand your form');
  const pick = document.querySelector('label.btn'); if (pick) pick.firstChild.textContent = 'Choose a PDF';
  set('#sampleForm', 'Sample form (DEMO)');
  set('#myRti', 'My RTI PDF');
  set('#yes', 'Yes, fill it');
  set('#prev', 'Back');
  set('#talk', 'Speak');
  set('#guideCopy', 'Guide copy (with marks)');
  set('#cleanCopy', 'Copy to submit (clean)');
  document.title = 'Mahiti · PDF Help';
}

// After the last spot: everything is checked; download the guide copy and
// go on to the follow-up (the demo application's status, Mahiti Watch).
function followUrl() {
  const src = new URLSearchParams(location.search).get('src') ?? '';
  const q = new URLSearchParams(src.split('?')[1] ?? '');
  if (!q.get('gsc')) return null;
  const [d, m, y] = String(q.get('applied') ?? '').split('/').map(Number);
  const base = d ? new Date(Date.UTC(y, m - 1, d)) : new Date();
  const later = new Date(base.getTime() + 41 * 86400000).toISOString().slice(0, 10);
  const out = new URLSearchParams({ gsc: q.get('gsc'), name: q.get('name') ?? '', applied: q.get('applied') ?? '', office: q.get('office') ?? '', today: later });
  if (location.search.includes('browservoice')) out.set('browservoice', '');
  return `/demo/status-page.html?${out}`;
}
function finish() {
  $('step').textContent = `${st.spots.length} / ${st.spots.length}`;
  $('title').textContent = TX('ಎಲ್ಲಾ ಜಾಗಗಳು ಮುಗಿದವು', 'All places checked');
  $('fill').hidden = true; $('offer').hidden = true;
  const url = followUrl();
  const line = TX('ಎಲ್ಲಾ ಜಾಗಗಳನ್ನು ನೋಡಿದ್ದೇವೆ. ಮಾರ್ಗದರ್ಶಿ ಪ್ರತಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.' + (url ? ' ನಂತರ ಅನುಸರಣೆ ಗುಂಡಿ ಒತ್ತಿ: ನಿಮ್ಮ ಅರ್ಜಿ ತಡವಾದರೆ ಮಾಹಿತಿ ನೋಡಿಕೊಳ್ಳುತ್ತದೆ.' : ''),
    'All places are checked. Download the guide copy.' + (url ? ' Then tap Follow-up: Mahiti keeps watch if your application is late.' : ''));
  $('say').textContent = line;
  speak(line);
  let b = document.getElementById('followBtn');
  if (url && !b) {
    b = document.createElement('a');
    b.id = 'followBtn'; b.className = 'btn primary'; b.href = url;
    b.style.cssText = 'margin-top:10px;width:100%;min-height:56px;text-decoration:none;background:#16a34a';
    b.textContent = TX('ಅನುಸರಣೆ · Follow-up (41 ದಿನಗಳ ನಂತರ, DEMO) →', 'Follow-up (41 days later, DEMO) →');
    $('guideCopy').after(b);
  }
}
