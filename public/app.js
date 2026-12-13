// Browser side: microphone, speech synthesis, screens.
// The conversation logic lives in shared/flow.js; this file only wires it
// to the Web Speech API (free, built into Chrome/Edge/Android) and the page.

import { start, handle, focusPoint, promptFor } from './shared/flow.js';
import { LANGS, UI, SAY, t } from './shared/i18n.js';
import {
  formatDate, todayISO, daysBetween, buildAppeal, renderText, renderAppealText, labels, officeShort,
} from './shared/drafter.js';
import { wardNumber, isCommand, hasWardWord, turnLooksIncomplete, fixDomainWords, normalise } from './shared/lexicon.js';
import { guideStart, guideHandle, factText, docsOf } from './shared/guide.js';
import { track, parseFiledOn, wantsAppeal, paperOrOnline, icsFor } from './shared/tracker.js';
import { buildDraft, addDays, classify } from './shared/drafter.js';
import { shouldCheck, mergeHeard } from './shared/ears.js';
import { earsOn, startClip, askEars } from './shared/earsclient.js';
import { pickNumber } from './profile/voicekit.js';
import { icon } from './shared/icons.js';
import { needLines, say as needSay, ui as needUi, loadRecent, saveRecent } from './shared/need.js';
import { mountTicks, tick, demoOn, resetDemo } from './shared/ticks.js';

// Hidden: ?reset=demo clears the demo journey (the demo-data button does the same).
if (new URLSearchParams(location.search).get('reset') === 'demo') { resetDemo(); location.replace('/'); }
mountTicks();

// First visit: no profile yet -> the sign-up card; the profile icon shows the name.
function renderOnboard() {
  let prof = null;
  try { prof = JSON.parse(localStorage.getItem('mahiti.profile.v1') || 'null'); } catch { /* none */ }
  const skipped = sessionStorage.getItem('mahiti.onboard.skip');
  document.getElementById('onboard')?.classList.toggle('hidden', Boolean(prof?.values?.name) || Boolean(skipped));
  const nm = prof?.values?.name;
  if (nm && document.getElementById('profileName')) { document.getElementById('profileName').textContent = nm.replace(/\s*\(DEMO\)/, ''); document.getElementById('profileName').dataset.named = '1'; }
}
if (location.search.includes('browservoice')) for (const a of document.querySelectorAll('#onboard a, #profileBtn')) a.href += (a.href.includes('?') ? '&' : '?') + 'browservoice';
document.getElementById('onboardSkip')?.addEventListener('click', () => { sessionStorage.setItem('mahiti.onboard.skip', '1'); renderOnboard(); });
renderOnboard();

const $ = (id) => document.getElementById(id);
const ui = (key, vars) => t(UI, key, app.lang, vars);

const app = {
  lang: 'kn',
  state: null,
  rules: null,
  sources: [],
  llm: false,
  listening: false,
  speaking: false,
  autoListen: true,
  voiceWarned: {},
  rec: null,
  meter: null,
  lastChange: null,
  lastHeard: '',
  showRoutes: false,
};

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ---------- boot ----------------------------------------------------------

async function boot() {
  try { const saved = localStorage.getItem('mahiti.lang'); if (saved && LANGS[saved]) app.lang = saved; } catch { /* default */ }
  try {
    const res = await fetch('/api/rules');
    const data = await res.json();
    app.rules = data.rules;
    app.sources = data.sources;
    app.llm = data.llm;
  } catch {
    app.rules = null;
  }
  try {
    const h = await (await fetch('/api/health')).json();
    const q = new URLSearchParams(location.search);
    app.serverSpeech = Boolean(h.speech) && !q.has('browservoice');
    // Listening: Chrome's recogniser by default (it follows natural pauses and
    // shows words live); VerbX speech-to-text only when asked with ?verbxstt.
    app.serverListen = app.serverSpeech && q.has('verbxstt');
  } catch { app.serverSpeech = false; app.serverListen = false; }

  $('homeBtn').addEventListener('click', () => { renderHome(); show('lang'); });
  $('requestsBtn').addEventListener('click', openRequests);
  $('reqTile').addEventListener('click', openRequests);
  $('rtiTile').addEventListener('click', () => begin(app.lang));
  $('homeOrb').addEventListener('click', () => begin(app.lang));
  $('guideTile').addEventListener('click', openGuide);
  document.querySelectorAll('[data-setlang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.setlang)));
  $('micBtn').addEventListener('click', onMic);
  $('dockMic').addEventListener('click', onMic);
  $('textToggle').addEventListener('click', () => toggleText());
  $('textForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('textInput').value.trim();
    if (!v) return;
    $('textInput').value = '';
    abortListening();
    stopSpeaking();
    submit(v, 1);
  });
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  translateStatic();
  renderHome();
  if (new URLSearchParams(location.search).get('seed') === 'demo') seedDemo();
  firstScreen();
}

// Opening Mahiti: a new person is welcomed (and asked to sign up or log in);
// someone with a profile goes straight to "what do you need?", or back to
// the service they were getting documents ready for. (Scripted tests keep
// the old home screen unless they ask for this.)
function firstScreen() {
  if (Array.isArray(window.__queue) && !window.__mahitiWelcome) return;
  const q = new URLSearchParams(location.search);
  if (q.has('home')) return;
  let prof = null;
  try { prof = JSON.parse(localStorage.getItem('mahiti.profile.v1') || 'null'); } catch { /* none */ }
  if (!prof?.values?.name && !sessionStorage.getItem('mahiti.onboard.skip')) { showWelcome(); return; }
  const pending = loadRecent().find((r) => r.step === 'stepDocs' && r.need);
  if (pending) { resumeRecent(pending); return; }
  if (q.has('from') || !loadRecent().some((r) => r.gsc)) begin(app.lang);
}

function showWelcome() {
  show('welcome');
  const sayIt = () => { wakeAudio(); reply([t(SAY, 'welcome', app.lang)]); };
  $('welcomeOrb').onclick = sayIt;
  $('wHear').onclick = sayIt;
  $('wSkip').onclick = () => { sessionStorage.setItem('mahiti.onboard.skip', '1'); renderHome(); show('lang'); };
  if (location.search.includes('browservoice')) for (const a of [$('wNew'), $('wLogin')]) a.href += (a.href.includes('?') ? '&' : '?') + 'browservoice';
  // Speak at once if the browser allows sound now; otherwise the first tap.
  sayIt();
  const once = (e) => { if (e.target.closest('a')) return; document.removeEventListener('pointerdown', once, true); if (!app.welcomed) sayIt(); };
  setTimeout(() => { app.welcomed = keepAwake?.state === 'running'; if (!app.welcomed) document.addEventListener('pointerdown', once, true); }, 600);
}

function show(name) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('active', s.id === `screen-${name}`);
  $('dock').classList.toggle('hidden', !['talk', 'guide', 'requests'].includes(name));
  document.body.dataset.screen = name;
  renderChoices();
  if (name !== 'talk') { abortListening(); stopSpeaking(); }
  window.scrollTo({ top: 0 });
}

function openRequests() {
  app.mode = 'requests';
  renderRequests();
  show('requests');
}

function setModeNote() {
  $('modeNote').textContent = `${ui('modeNote')}${SR ? '' : ` ${ui('noMic')}`}`;
}

const BRAND = { kn: 'ಮಾಹಿತಿ', en: 'Mahiti', hi: 'माहिती' };
const WELCOME_UI = {
  kn: { title: 'ಮಾಹಿತಿಗೆ ಸ್ವಾಗತ', line: 'ನೀವು ಹೊಸಬರಾದರೆ ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಮಾಡಿ. ಈಗಾಗಲೇ ಪ್ರೊಫೈಲ್ ಇದ್ದರೆ ಲಾಗಿನ್ ಮಾಡಿ.', sub: 'New here? Create your profile. Already have one? Log in.', nw: 'ಹೊಸ ಪ್ರೊಫೈಲ್ · New profile', login: 'ಲಾಗಿನ್ · Log in', hear: 'ಕೇಳಿ · Hear this', skip: 'ಪ್ರೊಫೈಲ್ ಇಲ್ಲದೆ ಮುಂದುವರಿಸಿ · Continue without a profile', prof: 'ನನ್ನ ಪ್ರೊಫೈಲ್' },
  en: { title: 'Welcome to Mahiti', line: 'New here? Create your profile. Already have a profile? Log in.', sub: 'Any government work, in your own words.', nw: 'New profile', login: 'Log in', hear: 'Hear this', skip: 'Continue without a profile', prof: 'My profile' },
  hi: { title: 'माहिती में स्वागत है', line: 'नए हैं तो प्रोफ़ाइल बनाइए। प्रोफ़ाइल है तो लॉग इन कीजिए।', sub: 'सरकार का कोई भी काम, अपने शब्दों में।', nw: 'नई प्रोफ़ाइल', login: 'लॉग इन', hear: 'सुनें', skip: 'बिना प्रोफ़ाइल के आगे बढ़ें', prof: 'मेरी प्रोफ़ाइल' },
};

function translateStatic() {
  document.documentElement.lang = app.lang;
  try { localStorage.setItem('mahiti.lang', app.lang); } catch { /* private mode */ }
  $('homeBtn').textContent = BRAND[app.lang] ?? BRAND.kn;
  const w = WELCOME_UI[app.lang] ?? WELCOME_UI.kn;
  const setText = (id, text) => { const el = $(id); if (!el) return; const ic = el.querySelector('svg'); el.textContent = text; if (ic) el.prepend(ic, ' '); };
  setText('welcomeTitle', w.title);
  const wl = document.querySelector('.welcome-line'); if (wl) wl.innerHTML = `${w.line}<br><small>${w.sub}</small>`;
  setText('welcomeAccent', app.lang === 'en' ? 'Any government work, in your own words' : app.lang === 'hi' ? 'सरकार का कोई भी काम, अपने शब्दों में' : 'Welcome to Mahiti · ಸರ್ಕಾರದ ಯಾವುದೇ ಕೆಲಸ, ನಿಮ್ಮ ಮಾತಿನಲ್ಲಿ');
  setText('wNew', w.nw); setText('wLogin', w.login); setText('wHear', w.hear); setText('wSkip', w.skip);
  const pn = $('profileName'); if (pn && !pn.dataset.named) pn.textContent = w.prof;
  const cc = document.querySelector('.call-card span:last-child');
  if (cc) cc.innerHTML = app.lang === 'en' ? '<b>Call Mahiti: 080 6539 3623</b><small>No smartphone? Just call. Kannada, Hindi, English.</small>' : app.lang === 'hi' ? '<b>माहिती को कॉल करें: 080 6539 3623</b><small>स्मार्टफ़ोन नहीं? बस कॉल करें। कन्नड़, हिंदी, अंग्रेज़ी।</small>' : '<b>ಮಾಹಿತಿಗೆ ಕರೆ ಮಾಡಿ: 080 6539 3623</b><small>ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಇಲ್ಲವೇ? ಕರೆ ಮಾಡಿ. ಕನ್ನಡ, ಹಿಂದಿ, ಇಂಗ್ಲಿಷ್.</small>';
  document.querySelectorAll('[data-setlang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.setlang === app.lang)));
  document.querySelectorAll('[data-ui]').forEach((el) => { el.textContent = ui(el.dataset.ui); });
  $('textInput').placeholder = ui('typeHere');
  $('micBtn').setAttribute('aria-label', ui('tapToSpeak'));
  $('dockMic').setAttribute('aria-label', ui('tapToSpeak'));
  $('homeOrb').setAttribute('aria-label', ui('tapToSpeak'));
  setModeNote();
  setStatus();
}

function setLang(next) {
  if (next === app.lang) return;
  if (app.state && $('screen-talk').classList.contains('active')) {
    // Same as saying the language name.
    submit({ kn: 'Kannada', hi: 'Hindi', en: 'English' }[next], 1, { silentUser: true });
  } else {
    app.lang = next;
    translateStatic();
    renderHome();
    if ($('screen-welcome').classList.contains('active')) reply([t(SAY, 'welcome', app.lang)]);
    if ($('screen-requests').classList.contains('active')) renderRequests();
  }
}

// ---------- home ------------------------------------------------------------

function renderHome() {
  const list = loadRequests();
  const today = todayISO();
  const late = list.filter((x) => track(x, today).late).length;
  $('lateDot').classList.toggle('hidden', !late);
  const sub = $('reqTileSub');
  sub.innerHTML = '';
  if (!list.length) sub.textContent = ui('noRequestsShort');
  else if (late) sub.append(el('span', { class: 'late-text' }, ui('lateN', { n: late })), ` · ${ui('appealReady')}`);
  else sub.textContent = ui('activeN', { n: list.length });
  renderRecent();
  renderImpact();
}

function renderRecent() {
  const box = $('recent');
  const items = loadRecent();
  box.innerHTML = '';
  box.classList.toggle('hidden', !items.length);
  if (!items.length) return;
  box.append(el('span', { class: 'label' }, needUi('recent', app.lang)),
    ...items.slice(0, 4).map((r) => (r.gsc
      ? el('div', { class: 'recent-item done' },
        el('span', {}, r.title, el('small', {}, `${needUi('stepSubmitted', r.lang)} · GSC ${r.gsc} · ${r.applied ?? ''}`)),
        el('button', { type: 'button', class: 'btn primary small', onclick: () => jumpAhead(r) }, needUi('jump', r.lang)))
      : el('button', { type: 'button', class: 'recent-item', onclick: () => resumeRecent(r) },
        el('span', {}, r.title, el('small', {}, `${needUi(r.step, r.lang)}${r.missing?.length ? ` · ${r.missing.slice(0, 3).join(', ')}` : ''}`)),
        icon('mic')))),
    el('p', { class: 'call-later' }, app.lang === 'kn' ? 'ಪ್ರಶ್ನೆ ಇದ್ದರೆ ಕರೆ ಮಾಡಿ: ' : 'Questions later? Call ', el('a', { href: 'tel:+918065393623' }, '080 6539 3623')));
}

// DEMO: jump past the Sakala time limit and let Watch read the application.
function jumpAhead(r) {
  const [d, m, y] = String(r.applied ?? '').split('/').map(Number);
  const base = d ? new Date(Date.UTC(y, m - 1, d)) : new Date();
  const later = new Date(base.getTime() + 41 * 86400000).toISOString().slice(0, 10);
  const q = new URLSearchParams({ gsc: r.gsc, name: r.name ?? '', applied: r.applied ?? '', office: r.office ?? '', today: later });
  if (location.search.includes('browservoice')) q.set('browservoice', '');
  window.open(`/demo/status-page.html?${q}`, '_blank');
}

// ---------- needs: any service, by voice --------------------------------

// Say something and resolve when it has been said (at most a few seconds),
// so the next screen does not cut it off.
function sayThen(lines) {
  return new Promise((resolve) => {
    renderChoices();
    for (const l of lines) addMsg('app', l);
    showReply(lines);
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(); } };
    speak(lines, fin);
    setTimeout(fin, 4500);
  });
}

function scriptLang(text) {
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
  if ((String(text).match(/[a-z]+/gi) ?? []).length >= 3) return 'en';
  return null;
}

function findServiceLocal(text) {
  return (app.services ?? []).find((s) => (s.keywords ?? []).some((k) => k && String(text).toLowerCase().includes(String(k).toLowerCase())));
}

function profilePlace() {
  try { const v = JSON.parse(localStorage.getItem('mahiti.profile.v1') || '{}').values ?? {}; return [v.village, v.taluk && `${v.taluk} taluk`, v.district && `${v.district} district`].filter(Boolean).join(', '); } catch { return ''; }
}

async function askNeed(text, lang) {
  try {
    const r = await fetch('/api/need', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang, place: profilePlace() }), signal: AbortSignal.timeout(16000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

function useLang(lang) {
  if (!lang || lang === app.lang || !LANGS[lang]) return;
  app.lang = lang;
  if (app.state) app.state = { ...app.state, lang };
  translateStatic();
}

function openNeed(n, { resume = false } = {}) {
  useLang(n.lang);
  app.mode = 'guide';
  const docs = n.documents?.value_list ?? [];
  // Documents are a checklist on screen; Mahiti asks once: are they ready?
  app.guide = { lang: n.lang, service: n, doc: -1, need: true, askReady: true };
  show('guide');
  renderGuide();
  if (!resume) saveRecent({ id: n.id, title: n.name_text || n.name_en, lang: n.lang, step: 'stepInfo', missing: docs, need: n });
  if (demoOn()) tick('found');
  if (!resume) reply(needLines(n));
}

// "Are the documents ready?" Yes: open the application page (same tab, after
// Mahiti has said so). No: save it and ask again when the person comes back.
function readyAnswer(yes) {
  const n = app.guide?.service;
  if (!n) return;
  abortListening();
  stopSpeaking();
  app.guide = { ...app.guide, askReady: false, done: true, goSite: yes };
  renderGuide();
  if (yes) {
    saveRecent({ id: n.id, title: n.name_text || n.name_en, lang: n.lang, step: 'stepSite', missing: [], need: n });
    const lines = [needSay('readyYes', n.lang)];
    for (const l of lines) addMsg('app', l);
    showReply(lines);
    // Open the page when Mahiti finishes saying so, and in any case within a
    // few seconds: an interrupted voice must never leave the person waiting.
    let opened = false;
    const go = () => { if (opened) return; opened = true; openSite(n, { sameTab: true }); };
    speak(lines, go);
    setTimeout(go, 5000);
    return;
  }
  saveRecent({ id: n.id, title: n.name_text || n.name_en, lang: n.lang, step: 'stepDocs', missing: n.documents?.value_list ?? [], need: n });
  reply([needSay('readyNo', n.lang)]);
}

// Open the official site in a new tab, telling the Mahiti extension why:
// the service, the step, and the non-sensitive profile fields to use.
// In the demo journey, the service's site is our DEMO form (no live site).
const DEMO_SITES = { income_certificate: '/demo/income-certificate.html' };
function openSite(n, { sameTab = false } = {}) {
  const demoKey = DEMO_SITES[n.id] ? n.id : /income|ಆದಾಯ|आय/i.test(`${n.id} ${n.name_en} ${n.name_text}`) ? 'income_certificate' : null;
  const demoUrl = (demoOn() || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) && demoKey ? `${location.origin}${DEMO_SITES[demoKey]}${location.search.includes('browservoice') ? '?browservoice' : ''}` : null;
  // On the demo laptop the form always has somewhere to go.
  const url = demoUrl ?? n.portal?.official_url ?? (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? `${location.origin}/demo/income-certificate.html` : null);
  if (!url) return;
  let values = {};
  try { values = JSON.parse(localStorage.getItem('mahiti.profile.v1') || '{}').values ?? {}; } catch { /* none */ }
  const intent = { service: n.name_en, service_text: n.name_text, lang: n.lang, step: 'apply', documents: n.documents?.value_list ?? [], profile: values, at: Date.now() };
  try { localStorage.setItem('mahiti.intent.v1', JSON.stringify(intent)); } catch { /* ignore */ }
  window.postMessage({ type: 'mahiti-intent', intent }, location.origin);
  const hash = `mahiti=${btoa(unescape(encodeURIComponent(JSON.stringify(intent))))}`;
  // A voice "open" is not a click, so a blocked new tab opens here instead.
  const w = sameTab ? null : window.open(`${url}#${hash}`, '_blank');
  if (w) { try { w.opener = null; } catch { /* other site */ } } else location.href = `${url}#${hash}`;
  saveRecent({ id: n.id, title: n.name_text || n.name_en, lang: n.lang, step: 'stepSite', missing: n.documents?.value_list ?? [], need: n });
}

function needLater(n) {
  saveRecent({ id: n.id, title: n.name_text || n.name_en, lang: n.lang, step: 'stepDocs', missing: n.documents?.value_list ?? [], need: n });
  app.guide = { ...app.guide, done: true };
  reply([needSay('saved', n.lang)]);
}

function resumeRecent(r) {
  wakeAudio();
  if (!r.need) return;
  openNeed(r.need, { resume: true });
  reply([needSay('welcomeBack', r.lang, { s: r.need.name_text || r.title })]);
}

function startClaim(lang) {
  if (!app.guide) app.guide = { lang, service: null, doc: -1 };
  app.mode = 'guide';
  app.guide = { ...app.guide, claim: true, claimResult: null };
  show('guide');
  renderGuide();
  reply([needSay('claimAsk', lang)]);
}

async function checkClaim(text) {
  const lang = scriptLang(text) ?? app.lang;
  app.guide = { ...app.guide, claim: false };
  reply([needSay('wait', lang)]);
  let r = null;
  try { const res = await fetch('/api/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang }), signal: AbortSignal.timeout(16000) }); r = res.ok ? await res.json() : null; } catch { /* offline */ }
  if (!r) { reply([needSay('offline', lang)]); return; }
  const head = needSay(r.verdict === 'yes' ? 'claimYes' : r.verdict === 'no' ? 'claimNo' : 'claimUnsure', lang);
  app.guide = { ...app.guide, claimResult: { head, answer: r.answer, source: r.source } };
  renderGuide();
  reply([head, r.answer, ...(r.from === 'model' ? [needSay('confirm', lang)] : [])]);
}

// Real counts from this server only; hidden until there is something real.
async function renderImpact() {
  const box = $('impact');
  let st;
  try { st = await (await fetch('/api/stats')).json(); } catch { box.classList.add('hidden'); return; }
  box.innerHTML = '';
  const cell = (num, cap) => el('div', { class: 'cell' }, el('span', { class: 'num' }, String(num)), el('span', { class: 'cap' }, cap));
  const cells = [];
  if (st.drafts) cells.push(cell(st.drafts, ui('impactDrafts')));
  if (st.forms) cells.push(cell(st.forms, ui('impactForms')));
  if (st.medianSeconds) cells.push(cell(st.medianSeconds < 120 ? `${st.medianSeconds}s` : `${Math.round(st.medianSeconds / 60)}m`, ui('impactTime')));
  if (st.userTests) cells.push(el('div', { class: 'cell tested' }, el('span', { class: 'num' }, String(st.userTests.people)), el('span', { class: 'cap' }, ui('impactTested', { n: st.userTests.unaided }))));
  box.append(...cells);
  box.classList.toggle('hidden', !cells.length);
}

// ---------- conversation -------------------------------------------------

function begin(lang) {
  wakeAudio();
  app.mode = 'rti';
  app.startedAt = 0;
  app.lang = lang;
  translateStatic();
  $('log').innerHTML = '';
  $('heard').textContent = '';
  $('draft').classList.add('hidden');
  document.body.classList.remove('has-draft', 'final');
  app.lastChange = null;
  app.showRoutes = false;
  const r = start(lang);
  app.state = r.state;
  $('talkLabel').textContent = ui('liveDraft');
  show('talk');
  if (!canListen()) { notice(ui('noMic')); toggleText(true); }
  reply(r.say);
}

function submit(text, confidence, { silentUser = false } = {}) {
  if (app.mode === 'guide') { guideSubmit(text); return; }
  if (app.mode === 'requests') { requestsSubmit(text); return; }
  if (!app.state) return;
  if (app.earsChoice) {
    const n = pickNumber(text);
    const pickedText = n && app.earsChoice[n - 1] ? app.earsChoice[n - 1] : (app.earsChoice.includes(text) ? text : null);
    if (!pickedText) {
      if (!String(text ?? '').trim()) { reply([t(SAY, 'pickOneOrTwo', app.lang)]); return; }
      // Not "one" or "two": the person answered again, so use that answer.
      app.earsChoice = null;
      renderChoices();
    }
    if (pickedText) {
      app.earsChoice = null;
      renderChoices();
      text = pickedText;
      silentUser = false;
    }
  }
  if (text && !app.startedAt) app.startedAt = Date.now();
  if (!silentUser && text) addMsg('user', text);
  if (app.state.stage !== 'ask_place') app.villageAsked = false;
  // A village name: find its Grama Panchayat, taluk and district (LGD) and
  // let the person pick, so the right office is chosen.
  if (app.state.stage === 'ask_place' && !app.villageAsked && text && !hasWardWord(text) && !/\d|ವಾರ್ಡ್|ward|बेंगलुरु|ಬೆಂಗಳೂರು|bengaluru|bangalore/i.test(text)) {
    app.villageAsked = true;
    let v = {};
    try { v = JSON.parse(localStorage.getItem('mahiti.profile.v1') || '{}').values ?? {}; } catch { /* none */ }
    fetch(`/api/village?q=${encodeURIComponent(text)}&taluk=${encodeURIComponent(v.taluk ?? '')}&district=${encodeURIComponent(v.district ?? '')}`, { signal: AbortSignal.timeout(4000) })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((r) => {
        const m = r?.matches ?? [];
        if (!m.length) { finishSubmit(text, confidence, null); return; }
        const gp = { kn: 'ಗ್ರಾಮ ಪಂಚಾಯಿತಿ', hi: 'ग्राम पंचायत', en: 'Grama Panchayat' }[app.lang];
        const tk = { kn: 'ತಾಲ್ಲೂಕು', hi: 'तालुका', en: 'taluk' }[app.lang];
        const ds = { kn: 'ಜಿಲ್ಲೆ', hi: 'ज़िला', en: 'district' }[app.lang];
        app.earsChoice = m.map((x) => `${x.village}, ${x.gp} ${gp}, ${x.taluk} ${tk}, ${x.district} ${ds}`);
        app.choiceKind = 'village';
        renderChoices();
        reply([t(SAY, 'villagePick', app.lang)]);
      });
    return;
  }
  // A request Mahiti does not recognise: say "please wait", ask the model
  // which department it is, then carry on without asking the person.
  if (app.state.stage === 'ask_question' && !app.routing && String(text).trim().split(/\s+/).length >= 2
      && (['generic', 'e_khata'].includes(classify(fixDomainWords(normalise(text)))) || /ಅರ್ಜಿ|ಹಾಕ|ಬೇಕು|apply|आवेदन|चाहिए|बनवा|योजना|ಯೋಜನೆ|ಗೃಹ|ಲಕ್ಷ್ಮಿ|scheme/i.test(text) && !/ಆಗಿಲ್ಲ|ಬಂದಿಲ್ಲ|ಸಿಕ್ಕಿಲ್ಲ|ಕೊಟ್ಟಿಲ್ಲ|ರಿಪೇರಿ|not |नहीं|records|ದಾಖಲೆಗಳು ಬೇಕು/i.test(text))) {
    app.routing = true;
    const lang = scriptLang(text) ?? app.lang;
    const spoken = sayThen([needSay('wait', lang)]);
    askNeed(text, lang).then((n1) => n1 ?? askNeed(text, lang)).then(async (need) => {
      await spoken;
      app.routing = false;
      if (need?.kind === 'service') { openNeed(need); return; }
      if (!need) { reply([needSay('offline', lang)]); app.state = { ...app.state, stage: 'ask_question' }; return; }
      // Something stuck: carry on to the RTI, with the department found.
      const route = need ? { caseId: classify(fixDomainWords(normalise(text))), department: { kn: need.department?.text, en: need.department?.en }, needs: [] }
        : await fetch('/api/route', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, alts: app.lastAlts ?? [] }), signal: AbortSignal.timeout(7000) }).then((res) => (res.ok ? res.json() : null)).catch(() => null);
      finishSubmit(text, confidence, route);
    });
    return;
  }
  finishSubmit(text, confidence, null);
}

function finishSubmit(text, confidence, route) {
  const r = handle(app.state, { text, confidence }, { rules: app.rules, route });
  const prevLang = app.state.lang;
  app.state = r.state;
  if (app.state.lang !== prevLang) { app.lang = app.state.lang; translateStatic(); }
  if (r.effects.includes('stopSpeaking')) { stopSpeaking(); return; }
  if (r.effects.includes('showText')) toggleText(true);
  if (r.effects.includes('draftReady')) maybeImprove();
  app.lastChange = r.effects.includes('fieldChanged') ? r.change : null;
  app.warnings = r.effects.includes('warnings') ? r.warnings : null;
  if (r.effects.includes('final')) onFinal();
  if (app.lastChange && app.state.stage === 'final') updateSaved(app.state.draft);
  renderDraft();
  focusDraft();
  reply(r.say);
}

// Yes/no and first/second questions get big buttons, never a text box.
function renderChoices() {
  const box = $('choices');
  const s = app.state;
  box.innerHTML = '';
  let opts = null;
  if (app.earsChoice) {
    box.innerHTML = '';
    document.body.classList.add('choosing');
    box.classList.remove('hidden');
    app.earsChoice.forEach((c, i) => box.append(el('button', { type: 'button', class: 'btn', onclick: () => { abortListening(); stopSpeaking(); submit(String(i + 1), 1, { silentUser: true }); } }, `${i + 1} · ${c}`)));
    return;
  }
  if (app.mode === 'rti' && s && ['confirm_place', 'ask_bpl', 'confirm_heard'].includes(s.stage)) {
    opts = [['yes', ui('yesBtn'), 'yes'], ['no', ui('noBtn'), '']];
  } else if (app.mode === 'rti' && s?.stage === 'choose_office' && s.options) {
    opts = s.options.map((k, i) => [i === 0 ? 'first' : 'second', officeShort(k, s.lang, { place: s.data.place, office: s.data.officeText }), '']);
  }
  const on = Boolean(opts);
  document.body.classList.toggle('choosing', on);
  box.classList.toggle('hidden', !on);
  if (!on) return;
  const word = { yes: { kn: 'ಹೌದು', hi: 'हाँ', en: 'yes' }, no: { kn: 'ಇಲ್ಲ', hi: 'नहीं', en: 'no' }, first: { kn: 'ಮೊದಲನೆಯದು', hi: 'पहला', en: 'first' }, second: { kn: 'ಎರಡನೆಯದು', hi: 'दूसरा', en: 'second' } };
  for (const [cmd, label, cls] of opts) {
    box.append(el('button', { type: 'button', class: `btn ${cls}`, onclick: () => { abortListening(); stopSpeaking(); submit(word[cmd][s.lang] ?? cmd, 1); } }, label));
  }
}

function reply(lines) {
  renderChoices();
  for (const l of lines) addMsg('app', l);
  showReply(lines);
  speak(lines, () => {
    const talking = app.mode === 'rti' && app.state && app.state.stage !== 'final' && $('screen-talk').classList.contains('active');
    const guiding = app.mode === 'guide' && $('screen-guide').classList.contains('active') && !app.guide?.done;
    if (app.autoListen && canListen() && (talking || guiding)) startListening();
  });
}

// The big line under the orb: what was done (dark), then the question (soft).
function showReply(lines) {
  const box = $('caption');
  box.innerHTML = '';
  if (!lines.length) return;
  let last = lines[lines.length - 1];
  // A point being read is already highlighted in the draft: ask, don't repeat it.
  const s = app.state;
  if (s?.stage === 'review' && s.reviewMode === 'cmd' && s.reviewIndex < (s.draft?.points.length ?? 0)) {
    const p = s.draft.points[s.reviewIndex];
    if (last.includes(p.text[s.lang] ?? p.text.en)) last = ui('pointOk', { n: s.reviewIndex + 1 });
  }
  if (lines.length > 1 && lines[0].length < 60) box.append(lines[0], el('br'), el('span', { class: 'soft' }, last));
  else box.append(last);
}

function addMsg(kind, text) {
  const div = document.createElement('div');
  div.className = `msg ${kind}`;
  div.textContent = text;
  $('log').appendChild(div);
  if (window.matchMedia?.('(min-width: 900px)').matches) { $('history').open = true; $('log').scrollTop = $('log').scrollHeight; }
  if (kind === 'user') { app.lastHeard = text; $('heard').textContent = `${ui('you')} · “${text}”`; }
  return div;
}

function notice(text) {
  addMsg('notice', text);
  $('heard').textContent = text;
}

function toggleText(force) {
  const f = $('textForm');
  const showIt = force ?? f.classList.contains('hidden');
  f.classList.toggle('hidden', !showIt);
  if (showIt) $('textInput').focus({ preventScroll: true });
}

// ---------- speech out ---------------------------------------------------

// Bluetooth headsets sleep between sentences and swallow Mahiti's first
// word; a near-silent tone (started on a tap, as browsers require) keeps
// them awake.
let keepAwake = null;
function wakeAudio() {
  if (keepAwake) { if (keepAwake.state === 'suspended') keepAwake.resume().catch(() => {}); return; }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0008;
    osc.frequency.value = 20;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    keepAwake = ctx;
  } catch { /* optional */ }
}

function pickVoice(lang) {
  const voices = speechSynthesis.getVoices();
  const code = LANGS[lang].speech.toLowerCase();
  return voices.find((v) => v.lang.toLowerCase() === code)
    || voices.find((v) => v.lang.toLowerCase().startsWith(lang))
    || null;
}

// Mahiti's own Kannada voice (VerbX through our server) when the server has
// a key; the browser's voice otherwise, or whenever that fails.
function speak(lines, done) {
  if (!lines.length) { done?.(); return; }
  if (app.serverSpeech) { serverSpeak(lines, done); return; }
  browserSpeak(lines, done);
}

// Sentence by sentence: every sentence is requested at once (Sarvam takes
// 3-6 s per request, longer for longer text), then played back to back on
// one Web Audio clock, so there is no gap or cut between them. A sentence
// that fails is asked for once more before any other voice is used, so the
// voice does not change in the middle of an answer.
function sentenceChunks(lines, max = 160) {
  const out = [];
  for (const line of lines.map((l) => String(l).trim()).filter(Boolean)) {
    const parts = line.match(/[^.?!।]+[.?!।]*\s*/g) ?? [line];
    let cur = '';
    for (const part of parts.map((x) => x.trim()).filter(Boolean)) {
      if (cur && cur.length + part.length + 1 > max) { out.push(cur); cur = ''; }
      cur = cur ? `${cur} ${part}` : part;
      // Very short pieces ("ಸರಿ.") are joined to the next sentence.
      if (cur.length >= 24) { out.push(cur); cur = ''; }
    }
    if (cur) out.push(cur);
  }
  // Join a trailing tiny piece to the one before it.
  for (let i = out.length - 1; i > 0; i -= 1) if (out[i].length < 12) { out[i - 1] = `${out[i - 1]} ${out[i]}`; out.splice(i, 1); }
  return out;
}

const ttsCache = new Map();
function ttsBytes(text, lang) {
  const key = `${lang}|${text}`;
  if (ttsCache.has(key)) return ttsCache.get(key);
  const get = () => fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang }) })
    .then((res) => { if (!res.ok) throw new Error(String(res.status)); return res.arrayBuffer(); });
  const p = get().catch(() => get());
  ttsCache.set(key, p);
  p.catch(() => ttsCache.delete(key));
  if (ttsCache.size > 200) ttsCache.delete(ttsCache.keys().next().value);
  return p;
}

function audioCtx() {
  wakeAudio();
  if (keepAwake?.state === 'suspended') keepAwake.resume().catch(() => {});
  return keepAwake;
}

async function serverSpeak(lines, done) {
  stopSpeaking();
  const token = (app.speakToken = (app.speakToken ?? 0) + 1);
  app.speaking = true;
  setStatus();
  const chunks = sentenceChunks(lines);
  const lang = app.lang;
  const ctx = audioCtx();
  const ready = chunks.map((text) => ttsBytes(text, lang).then((buf) => (ctx ? ctx.decodeAudioData(buf.slice(0)) : buf)));
  ready.forEach((p) => p.catch(() => {}));
  app.sources = [];
  let at = 0;
  let i = 0;
  const waitUntil = (t) => new Promise((r) => setTimeout(r, Math.max(0, (t - ctx.currentTime) * 1000)));
  try {
    if (!ctx) throw new Error('no audio context');
    for (; i < chunks.length; i += 1) {
      const buf = await ready[i];
      if (token !== app.speakToken) return;
      at = Math.max(at, ctx.currentTime + 0.03);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(at);
      app.sources.push(src);
      at += buf.duration + 0.18;
    }
    await waitUntil(at - 0.18);
    if (token !== app.speakToken) return;
    app.speaking = false;
    setStatus();
    done?.();
  } catch {
    if (token !== app.speakToken) return;
    // Finish what is already playing, then say the rest in the browser voice.
    if (ctx && at) await waitUntil(at);
    if (token !== app.speakToken) return;
    app.speaking = false;
    browserSpeak(chunks.slice(i), done);
  }
}

function browserSpeak(lines, done) {
  if (!('speechSynthesis' in window) || !lines.length) { done?.(); return; }
  const voice = pickVoice(app.lang);
  if (!voice) {
    if (!app.voiceWarned[app.lang]) { app.voiceWarned[app.lang] = true; addMsg('notice', ui('noVoice')); }
    done?.();
    return;
  }
  speechSynthesis.cancel();
  app.speaking = true;
  setStatus();
  try {
    lines.forEach((line, i) => {
      const u = new SpeechSynthesisUtterance(line);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.95;
      if (i === lines.length - 1) {
        u.onend = () => { app.speaking = false; setStatus(); done?.(); };
        u.onerror = () => { app.speaking = false; setStatus(); done?.(); };
      }
      speechSynthesis.speak(u);
    });
  } catch {
    // A broken voice must never leave the app stuck: show the text, listen on.
    app.speaking = false;
    setStatus();
    done?.();
  }
}

function stopSpeaking() {
  app.speakToken = (app.speakToken ?? 0) + 1;
  if (app.audio) { app.audio.pause(); app.audio = null; }
  for (const src of app.sources ?? []) { try { src.stop(); } catch { /* not started */ } }
  app.sources = [];
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  app.speaking = false;
  setStatus();
}

// ---------- speech in ----------------------------------------------------

function canListen() {
  return Boolean(SR || (app.serverListen && window.MediaRecorder && navigator.mediaDevices?.getUserMedia));
}

function onMic() {
  wakeAudio();
  if (app.speaking) { stopSpeaking(); startListening(); return; }
  if (app.listening) { stopListening(); return; }
  if (!canListen()) { notice(ui('noMic')); toggleText(true); return; }
  startListening();
}

function startListening() {
  if (app.listening) return;
  if (app.serverListen && window.MediaRecorder && navigator.mediaDevices?.getUserMedia && !app.recordFailed) { startRecording(); return; }
  if (!SR) return;
  // Second listening layer: for place, name and address answers, record the
  // same turn so it can be checked by our server's transcription.
  const EARS_KIND = { ask_place: 'address', ask_name: 'name', ask_address: 'address' };
  const kind = app.mode === 'rti' && !app.earsChoice ? EARS_KIND[app.state?.stage] : null;
  const clipP = kind ? earsOn().then((on) => (on ? startClip() : null)) : Promise.resolve(null);
  const rec = new SR();
  rec.lang = LANGS[app.lang].speech;
  rec.interimResults = true;
  rec.maxAlternatives = 4;
  // Mahiti, not Chrome, decides when the person has finished (the Ruko
  // listening layer): keep listening through short pauses, end the turn
  // after a quiet moment, and wait longer when the sentence is unfinished
  // ("ನಮ್ಮ ವಾರ್ಡ್…", "ಮತ್ತು…", "12 ಅಲ್ಲ…").
  rec.continuous = true;
  let finalText = '';
  let confidence = 1;
  let failedWith = null;
  let alts = [];
  let segments = 0;
  let endTimer = 0;
  const started = Date.now();
  const endTurnSoon = (heard) => {
    clearTimeout(endTimer);
    const wait = !heard ? 8000 : turnLooksIncomplete(heard) ? 2800 : 1200;
    endTimer = setTimeout(() => { try { rec.stop(); } catch { /* ended */ } }, Date.now() - started > 25000 ? 0 : wait);
  };
  rec._clear = () => clearTimeout(endTimer);
  endTurnSoon('');

  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const r = e.results[i];
      if (r.isFinal) {
        finalText = `${finalText} ${r[0].transcript}`.trim();
        confidence = r[0].confidence;
        segments += 1;
        alts = Array.from(r).map((a) => a.transcript.trim());
      } else {
        interim += r[0].transcript;
      }
    }
    const heard = `${finalText} ${interim}`.trim();
    if (heard) $('heard').textContent = `${ui('you')} · “${heard}”`;
    endTurnSoon(heard);
  };
  rec.onerror = (e) => {
    // 'no-speech' means silence: treat as not heard. Anything else is the
    // engine or the mic failing, which is not the user's fault.
    if (e.error !== 'no-speech') failedWith = e.error;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { notice(ui('noMic')); toggleText(true); app.autoListen = false; }
  };
  rec.onend = () => {
    rec._clear();
    // A session stopped by a button may end after a new one started: it
    // must not touch the new one.
    if (app.rec !== rec) return;
    app.listening = false;
    stopMeter();
    setStatus();
    app.rec = null;
    if (rec._aborted) return;
    if (failedWith) {
      app.autoListen = false;
      if (failedWith !== 'not-allowed' && failedWith !== 'service-not-allowed') notice(ui('noMic'));
      toggleText(true);
      return;
    }
    // Silence: stop quietly and wait for a tap, never nag in a loop.
    if (!finalText.trim()) { $('heard').textContent = ui('tapWhenReady'); return; }
    app.lastAlts = alts.slice(1, 4);
    const chosen = segments === 1 ? pickHeard(finalText.trim(), alts) : finalText.trim();
    clipP.then(async (clip) => {
      const blob = clip ? await clip.stop() : null;
      if (!blob || !shouldCheck({ field: kind, confidence, chromeText: chosen })) { submit(chosen, chosen === finalText.trim() ? confidence : 1); return; }
      $('status').textContent = ui('checking');
      const r = await askEars(blob, kind);
      const m = mergeHeard({ chrome: chosen, ears: r?.text, field: kind, prompt: r?.prompt });
      setStatus();
      if (m.status === 'agree') { submit(chosen, 1); $('heard').replaceChildren(`${ui('you')} · “${chosen}” `, icon('check'), ' checked twice'); return; }
      if (m.status !== 'differ') { submit(m.use || chosen, 1); return; }
      // The two listeners disagree: do not guess, ask which one.
      app.earsChoice = m.choices;
      renderChoices();
      reply([t(SAY, 'heardTwoWays', app.lang, { a: m.choices[0], b: m.choices[1] })]);
    });
  };
  try {
    rec.start();
    app.rec = rec;
    app.listening = true;
    setStatus();
    startMeter();
  } catch {
    app.listening = false;
  }
}

function stopListening() {
  if (app.recorder) { app.recorder.stopNow(); return; }
  if (app.rec) app.rec.stop();
}

// When a short answer is expected, prefer the recogniser's guess that is
// one (ಹೌದು, ಸರಿ, ಬದಲಿಸಿ, "ವಾರ್ಡ್ 14") over a first guess that is not.
const SHORT = ['yes', 'no', 'ok', 'change', 'remove', 'done', 'add', 'first', 'second', 'back', 'restart'];
function pickHeard(first, alts) {
  const st = app.state;
  if (!first || alts.length < 2 || app.mode !== 'rti' || !st) return first;
  const expectsShort = ['confirm_heard', 'confirm_place', 'ask_bpl', 'choose_office', 'final'].includes(st.stage) || (st.stage === 'review' && st.reviewMode === 'cmd');
  if (!expectsShort) return first;
  const valid = (t) => SHORT.some((c) => isCommand(t, c)) || hasWardWord(t);
  if (valid(first)) return first;
  return alts.find(valid) ?? first;
}

// Stop without submitting what was heard (a button was used instead).
function abortListening() {
  if (app.recorder) { app.recorder.abort(); return; }
  if (app.rec) {
    const rec = app.rec;
    rec._aborted = true;
    rec._clear?.();
    app.rec = null;
    app.listening = false;
    stopMeter();
    setStatus();
    try { rec.abort(); } catch { /* already stopped */ }
  }
}

// Record one answer and send it to our server's speech-to-text (VerbX).
// Stops after a short pause once the person has spoken, or after 12 s.
async function startRecording() {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    app.recordFailed = true;
    notice(ui('noMic'));
    toggleText(true);
    return;
  }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize);
  const chunks = [];
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
  const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  let aborted = false;
  let spoke = false;
  let quietSince = 0;
  const started = performance.now();
  let raf = 0;
  const cleanup = () => {
    cancelAnimationFrame(raf);
    stream.getTracks().forEach((tr) => tr.stop());
    ctx.close();
    document.documentElement.style.setProperty('--level', '1');
    app.recorder = null;
    app.listening = false;
    setStatus();
  };
  const tick = () => {
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    const rms = Math.sqrt(sum / buf.length);
    if (!REDUCED) document.documentElement.style.setProperty('--level', String(1 + Math.min(rms * 4, 0.35)));
    const now = performance.now();
    if (rms > 0.03) { spoke = true; quietSince = 0; } else if (spoke && !quietSince) quietSince = now;
    if ((spoke && quietSince && now - quietSince > 1100) || now - started > 12000 || (!spoke && now - started > 7000)) { if (mr.state === 'recording') mr.stop(); return; }
    raf = requestAnimationFrame(tick);
  };
  mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  mr.onstop = async () => {
    cleanup();
    if (aborted) return;
    if (!spoke) { $('heard').textContent = ui('tapWhenReady'); return; }
    $('status').textContent = ui('understanding');
    try {
      const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
      const b64 = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.onerror = reject; r.readAsDataURL(blob); });
      const res = await fetch('/api/stt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ audio_base64: b64, lang: app.lang }) });
      if (!res.ok) throw new Error(String(res.status));
      const { text } = await res.json();
      setStatus();
      if (text) $('heard').textContent = `${ui('you')} · “${text}”`;
      submit(text, 1);
    } catch {
      // Our speech service failed: use the browser's recogniser from now on.
      app.recordFailed = true;
      setStatus();
      if (SR) startListening(); else { notice(ui('noMic')); toggleText(true); }
    }
  };
  app.recorder = {
    stopNow: () => { if (mr.state === 'recording') mr.stop(); },
    abort: () => { aborted = true; if (mr.state === 'recording') mr.stop(); else cleanup(); },
  };
  mr.start();
  app.listening = true;
  setStatus();
  tick();
}

// The orb grows with the voice so people can see the phone is hearing them.
async function startMeter() {
  try {
    if (!navigator.mediaDevices?.getUserMedia) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const tick = () => {
      if (!app.meter) return;
      an.getByteTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += ((v - 128) / 128) ** 2;
      const rms = Math.sqrt(sum / buf.length);
      if (!REDUCED) document.documentElement.style.setProperty('--level', String(1 + Math.min(rms * 4, 0.35)));
      app.meter.raf = requestAnimationFrame(tick);
    };
    app.meter = { stream, ctx, raf: 0 };
    if (!app.listening) { stopMeter(); return; }
    tick();
  } catch {
    app.meter = null;
  }
}

function stopMeter() {
  document.documentElement.style.setProperty('--level', '1');
  if (!app.meter) return;
  cancelAnimationFrame(app.meter.raf);
  app.meter.stream.getTracks().forEach((tr) => tr.stop());
  app.meter.ctx.close();
  app.meter = null;
}

function setStatus() {
  document.body.classList.toggle('listening', app.listening);
  document.body.classList.toggle('speaking', app.speaking);
  $('status').textContent = app.listening ? ui('listening') : app.speaking ? ui('speaking') : ui('tapToSpeak');
}

// ---------- small DOM helpers ---------------------------------------------

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false && kid !== '') e.append(kid);
  return e;
}

// Split-flap digits. Changed digits turn when `from` is given.
function flips(value, { from = null, small = false, hotLast = false } = {}) {
  const digits = String(value).split('');
  const old = from === null ? null : String(from).padStart(digits.length, ' ').split('');
  const box = el('div', { class: `flips${small ? ' sm' : ''}`, 'aria-label': String(value), role: 'img' });
  digits.forEach((dgt, i) => {
    const changed = old && old[i] !== dgt;
    const tile = el('div', { class: `flip${changed || (hotLast && i === digits.length - 1) ? ' hot' : ''}`, 'aria-hidden': 'true' }, changed ? old[i].trim() || '0' : dgt);
    if (changed) {
      if (REDUCED) tile.textContent = dgt;
      else {
        setTimeout(() => tile.classList.add('turning'), 60 + i * 90);
        setTimeout(() => { tile.textContent = dgt; }, 60 + i * 90 + 190);
        setTimeout(() => tile.classList.remove('turning'), 60 + i * 90 + 460);
      }
    }
    box.append(tile);
  });
  return box;
}

const DAYS = { kn: 'ದಿನ', hi: 'दिन', en: 'days' };

// ---------- the draft slab (review) and the ready screen (final) ----------

function renderDraft() {
  const s = app.state;
  const box = $('draft');
  const has = Boolean(s?.draft && ['review', 'final'].includes(s.stage));
  document.body.classList.toggle('has-draft', has);
  document.body.classList.toggle('final', has && s.stage === 'final');
  if (!has) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  box.innerHTML = '';
  $('talkLabel').textContent = s.stage === 'final' ? ui('readyLabel') : ui('liveDraft');
  if (s.stage === 'final') renderReady(box);
  else renderReview(box);
}

function renderReview(box) {
  const s = app.state;
  const d = s.draft;
  const l = s.lang;
  const change = app.lastChange;
  const ward = wardNumber(d.place);

  // The field people most often fix: the ward, as flip digits.
  const head = el('div', { class: 'field-head' });
  if (ward !== null) {
    const wasLine = change?.field === 'ward' && change.from
      ? el('span', { class: 'was' }, el('s', {}, `${ui('was')} ${change.from}`), ` · ${ui('noRestart')}`)
      : el('span', { class: 'was' }, d.place.replace(/^[^,]*,\s*/, '') || ' ');
    head.append(
      el('div', { class: 'meta' }, el('span', { class: 'label' }, ui('wardLabel')), wasLine),
      flips(ward, { from: change?.field === 'ward' ? change.from : null, hotLast: change?.field === 'ward' }),
    );
  } else {
    head.append(el('div', { class: 'meta' },
      el('span', { class: 'label' }, ui('placeLabel')),
      el('span', { class: 'place-text' }, d.place || '-'),
      change && change.field !== 'ward' ? el('span', { class: 'was' }, `${t(SAY, 'changed', l)} · ${ui('noRestart')}`) : ''));
  }

  const pts = el('ol', { class: 'pts' }, d.points.map((p, i) => el('li', {
    class: i === s.reviewIndex ? 'current' : '',
    onclick: () => { abortListening(); const r = focusPoint(app.state, i); app.state = r.state; app.lastChange = null; renderDraft(); reply(r.say); },
  },
  el('span', { class: 'n' }, String(i + 1)),
  el('span', {}, p.text[l] ?? p.text.en, p.edited ? el('span', { class: 'tag' }, ui('edited')) : ''))));

  // Keys send the same words a user would say.
  const cmd = (word) => () => { abortListening(); stopSpeaking(); addMsg('user', ui(word)); submit(word, 1, { silentUser: true }); };
  const keys = el('div', { class: 'keys' },
    el('button', { type: 'button', class: 'key', onclick: cmd('ok') }, ui('ok')),
    el('button', { type: 'button', class: 'key', onclick: cmd('change') }, ui('change')),
    el('button', { type: 'button', class: 'key', onclick: cmd('remove') }, ui('removeShort')),
    el('button', { type: 'button', class: 'key go', onclick: cmd('done') }, ui('done')));

  const warns = app.warnings?.length
    ? el('div', { class: 'warns' }, app.warnings.map((w) => el('p', { class: 'note unverified' }, t(SAY, `warn_${w.code}`, l, w.vars))))
    : '';

  box.append(
    head,
    el('div', { class: 'divider' }),
    pts,
    warns,
    keys,
    el('button', { type: 'button', class: 'link-btn', onclick: cmd('add') }, `+ ${ui('add')}`),
    el('p', { class: 'note plain' }, ui('editHint')),
    fullDetails(d, l),
  );
}

function fullDetails(d, l) {
  return el('details', { class: 'details' },
    el('summary', {}, ui('fullApplication')),
    el('dl', {},
      el('div', {}, el('dt', {}, ui('to')), el('dd', {}, d.office[l] ?? d.office.en)),
      el('div', {}, el('dt', {}, ui('subject')), el('dd', {}, d.subject[l] ?? d.subject.en)),
      el('div', {}, el('dt', {}, ui('place')), el('dd', {}, d.place)),
      el('div', {}, el('dt', {}, ui('period')), el('dd', {}, d.period)),
      el('div', {}, el('dt', {}, ui('applicant')), el('dd', {}, `${d.applicant.name}, ${d.applicant.address}`)),
      el('div', {}, el('dt', {}, ui('fee')), el('dd', {}, feeText(d, l)))),
    d.officeVerified ? '' : el('p', { class: 'note unverified', style: 'margin-top:10px' }, ui('officeCheck')),
    el('p', { class: 'note plain', style: 'margin-top:8px' }, ui('checkNote')));
}

function renderReady(box) {
  const s = app.state;
  const d = s.draft;
  const l = s.lang;
  const change = app.lastChange;
  const short = officeShort(d.officeKey, l, { place: d.place, office: d.office[l] });
  const subjLine = titleOf(d, l);

  const stack = el('div', { class: 'stack' },
    el('div', { class: 'back' }),
    el('div', { class: 'front' },
      el('span', { class: 'form-tag' }, 'FORM-A · ನಮೂನೆ-ಅ'),
      el('span', { class: 'form-subj' }, subjLine),
      el('span', { class: 'form-to' }, short),
      el('span', { class: 'divider', style: 'margin:4px 0' }),
      d.points.slice(0, 3).map((p, i) => el('span', { class: 'form-pt' }, `${i + 1} · ${p.text[l] ?? p.text.en}`)),
      el('span', { class: 'form-foot' }, d.langs.length > 1 ? ui('bilingualPdf') : ui('englishPdf'))));

  const days = d.replyDays ?? 30;
  const slab = el('div', { class: 'slab' },
    el('div', { class: 'col' },
      el('span', { class: 'label' }, ui('replyDueLabel')),
      el('span', { class: 'big-date' }, d.dueDate ? formatDate(d.dueDate, l) : '-'),
      el('span', { class: 'sub' }, ui('fromReceipt', { n: days }))),
    flips(days, { small: true, hotLast: true }));

  const feeVerified = !d.bpl;
  const fee = el('div', { class: 'fee-row' },
    el('span', {}, d.bpl ? ui('bplFree100') : `${feeText(d, l)} · ${ui('bplFreeShort')}`),
    el('span', { class: `badge${feeVerified ? '' : ' warn'}` }, feeVerified ? ui('sourced') : ui('pleaseConfirm')));

  const changedNote = change
    ? el('p', { class: 'note plain' }, change.field === 'ward' ? t(SAY, 'wardChanged', l, { n: change.to }) : ui('updatedPdf'))
    : '';

  const pdf = () => downloadPdf('/api/pdf', { draft: d }, `RTI-${d.createdOn}.pdf`);
  const routes = app.showRoutes ? filingRoutes(l) : '';

  box.append(
    el('div', { class: 'ready-head' },
      el('p', { class: 'accent-line' }, ui('readyLine')),
      el('h1', {}, ui('readyTitle'))),
    stack,
    changedNote,
    slab,
    fee,
    el('div', { class: 'btn-col' },
      el('button', { type: 'button', class: 'btn primary', onclick: pdf }, ui('downloadPdf')),
      el('div', { class: 'btn-row3' },
        el('a', { class: 'btn', href: `https://wa.me/?text=${encodeURIComponent(renderText(d, l))}`, target: '_blank', rel: 'noopener' }, ui('whatsApp')),
        el('button', { type: 'button', class: 'btn', onclick: (e) => copyText(renderText(d, l) + (l === 'en' ? '' : `\n\n---\n\n${renderText(d, 'en')}`), e.currentTarget) }, ui('copyShort')),
        el('button', { type: 'button', class: 'btn', 'aria-expanded': String(app.showRoutes), onclick: () => { app.showRoutes = !app.showRoutes; app.lastChange = null; renderDraft(); } }, ui('howToFile')))),
    routes,
    d.officeVerified ? '' : el('p', { class: 'note unverified' }, ui('officeCheck')),
    el('button', { type: 'button', class: 'link-btn', onclick: openRequests }, `${ui('myRequests')} →`),
    fullDetails(d, l),
    sourcesBlock(d),
    el('p', { class: 'fine' }, ui('submitNote')),
  );
}

// A short title: "ವಾರ್ಡ್ 14 ರಸ್ತೆ ದುರಸ್ತಿಯ ದಾಖಲೆಗಳು" rather than the formal subject.
function titleOf(d, l) {
  if (d.caseId === 'road_repair') return t(UI, 'roadRecords', l, { place: d.place.split(',')[0] });
  if (UI[`title_${d.caseId}`]) return t(UI, `title_${d.caseId}`, l);
  return d.subject[l] ?? d.subject.en;
}

function filingRoutes(l) {
  const r = (key) => el('div', { class: 'route' }, el('b', {}, ui(`${key}Title`)), ui(`${key}Body`));
  return el('div', { class: 'routes' }, r('routeOnline'), r('routePaper'), r('routeHelp'));
}

// Keep the point being read (or the top of the ready screen) in view.
function focusDraft() {
  if (app.state?.stage === 'final') { if (app.lastChange) return; window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const target = document.querySelector('#draft li.current');
  if (target && window.innerWidth < 900) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function feeText(d, l) {
  if (d.bpl) return ui('bplYes');
  if (!d.fee.amount) return labels(l).feeUnknown;
  return `${ui('feeWord')} ₹${d.fee.amount}`;
}

function sourcesBlock(d) {
  const ids = new Set(['reply_days', 'life_liberty_hours', 'bpl_no_fee', 'first_appeal_days', 'deemed_refusal', 'ka_application_fee', 'ka_payment_modes_form_a', 'ka_bpl_exemption', 'ka_bpl_free_pages', 'ka_application_form', 'rti_online_portal', 'ka_online_portal', 'ka_portal_only', 'ka_paper_registration_days', 'ka_one_subject_150_words']);
  const list = app.sources.filter((x) => ids.has(x.id));
  return el('details', { class: 'sources' },
    el('summary', {}, ui('sources')),
    el('ul', {}, list.map((x) => el('li', {},
      `${x.text} `, el('span', {}, `(${x.law}) `),
      x.verified ? '' : el('span', { class: 'unverified' }, `[${ui('notVerified')}] `),
      el('a', { href: x.url, target: '_blank', rel: 'noopener' }, x.url)))));
}

async function downloadPdf(url, body, filename) {
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  } catch {
    notice(ui('pdfFailed'));
  }
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = el('textarea', {}, text);
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  const old = btn.textContent;
  btn.textContent = ui('copied');
  setTimeout(() => { btn.textContent = old; }, 1500);
}

// Optional model rewrite for requests that matched no built-in case.
async function maybeImprove() {
  const s = app.state;
  if (!app.llm || s?.draft?.caseId !== 'generic') return;
  try {
    const res = await fetch('/api/improve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ draft: s.draft }) });
    const { draft } = await res.json();
    if (draft && app.state.stage === 'review' && app.state.reviewIndex === 0) {
      app.state = { ...app.state, draft };
      renderDraft();
    }
  } catch { /* keep the rules-only draft */ }
}

// ---------- How do I apply ----------------------------------------------

async function openGuide() {
  wakeAudio();
  app.mode = 'guide';
  if (!app.services) {
    try { app.services = (await (await fetch('/api/services')).json()).services; } catch { app.services = []; }
  }
  const r = guideStart(app.lang);
  app.guide = r.state;
  $('gHeard').textContent = '';
  show('guide');
  renderGuide();
  if (!canListen()) toggleText(true);
  reply(r.say);
}

function guideSubmit(text) {
  if (!app.guide || !text) { reply([t(SAY, 'notHeard', app.lang)]); return; }
  $('gHeard').textContent = `${ui('you')} · “${text}”`;
  addMsg('user', text);
  const n = app.guide.service;
  if (app.guide.claim) { checkClaim(text); return; }
  if (app.guide.askReady && n) {
    if (isCommand(text, 'yes') || /ಸಿದ್ಧವಿದೆ|ಇದೆ|ready|तैयार हैं/i.test(text) && !/ಇಲ್ಲ|not|नहीं/i.test(text)) { readyAnswer(true); return; }
    if (isCommand(text, 'no') || /ಇಲ್ಲ|ಇನ್ನೂ|not yet|नहीं/i.test(text)) { readyAnswer(false); return; }
  }
  if (n?.portal?.official_url && /ತೆರೆ|ತೆಗೆ|open|खोल|ಓಪನ್/i.test(text)) { openSite(n); return; }
  if (n && /ಆಮೇಲೆ|ನಂತರ|later|बाद में|ದಾಖಲೆ ಇಲ್ಲ/i.test(text)) { needLater(n); return; }
  if (!findServiceLocal(text) && !isCommand(text, 'yes') && !isCommand(text, 'ok') && !isCommand(text, 'back') && String(text).trim().split(/\s+/).length >= 2) {
    const lang = scriptLang(text) ?? app.lang;
    const spoken = sayThen([needSay('wait', lang)]);
    askNeed(text, lang).then((n1) => n1 ?? askNeed(text, lang)).then(async (need) => { await spoken; if (need) openNeed(need); else reply([needSay('offline', lang)]); });
    return;
  }
  if (app.guide.askReady && n) { reply([needSay('yesOrNo', n.lang)]); return; }
  const r = guideHandle(app.guide, text, app.services ?? []);
  app.guide = { ...r.state, done: r.effects.includes('docsDone') };
  renderGuide();
  reply(r.say);
}

function renderGuide() {
  const g = app.guide;
  const l = app.lang;
  const box = $('gBody');
  box.innerHTML = '';
  if (!g?.service) {
    $('gTitle').textContent = ui('guideAsk');
    $('gLine').textContent = ui('guideAskLine');
    box.append(el('div', { class: 'chips' }, (app.services ?? []).map((s) => el('button', { type: 'button', class: 'chip', onclick: () => { abortListening(); stopSpeaking(); guideSubmit(s.keywords[0]); } }, l === 'en' ? s.name_en : s.name_kn))));
    return;
  }
  const s = g.service;
  $('gTitle').textContent = l === 'en' ? s.name_en : s.name_kn;
  $('gLine').textContent = ui('guideLine', { name: s.name_en });
  const card = (label, fact, text) => el('div', { class: 'g-card' },
    el('span', { class: 'label' }, label),
    el('b', {}, text),
    fact && fact.verified === false ? el('span', { class: 'confirm' }, ui('pleaseConfirmSmall')) : '');
  const docs = docsOf(s, l);
  const tick = () => { const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('viewBox', '0 0 24 24'); sv.setAttribute('class', 'tick'); sv.innerHTML = '<path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'; return sv; };
  const official = s.portal?.official_url;
  const L = s.lang ?? l;
  const srcTag = (f) => (!f ? '' : el('span', { class: 'g-src' }, f.from === 'model' || !f.source
    ? `${needUi('fromModel', L)} · ${needUi('confirm', L)}`
    : /^https?:/.test(f.source)
      ? el('a', { href: f.source, target: '_blank', rel: 'noopener' }, `${needUi(f.from === 'page' ? 'fromPage' : 'fromFile', L)} · ${new URL(f.source).hostname}${f.verified === false ? ` · ${needUi('confirm', L)}` : ''}`)
      : `${f.source}${f.verified === false ? ` · ${needUi('confirm', L)}` : ''}`));
  if (s.department) {
    $('gTitle').textContent = s.name_text || s.name_en;
    $('gLine').textContent = s.name_en;
    box.append(el('div', { class: 'g-cards' },
      el('div', { class: 'g-card' }, el('span', { class: 'label' }, needUi('dept', L)), el('b', {}, s.department.text || s.department.en), srcTag(s.department)),
      el('div', { class: `g-card${s.apply_alone === 'no' ? ' g-alone-no' : ''}` }, el('span', { class: 'label' }, needUi('alone', L)), el('b', {}, needUi(s.apply_alone, L)))));
  }
  box.append(
    s.status ? el('div', { class: 'g-now' },
      el('span', { class: 'label' }, ui('rightNowLabel')),
      el('p', {}, factText(s.status, l)),
      el('span', { class: 'src' }, `${ui('sourceWord')} · ${new URL(s.status.source).hostname}${s.status.verified ? '' : ` · ${ui('pleaseConfirmSmall')}`}`)) : '',
    el('div', { class: 'g-cards' },
      card(ui('whereLabel'), s.portal, l === 'kn' && s.portal?.where_kn ? s.portal.where_kn : (s.offline?.value?.[0] ?? '-')),
      card(ui('feeLabel'), s.fee, factText(s.fee, l) || '—'),
      card(ui('daysLabel'), s.time, factText(s.time, l) || '—')),
    s.department && g.goSite ? el('div', { class: 'ready-box' },
      el('button', { type: 'button', class: 'btn primary', id: 'goSite', style: 'min-height:64px;font-size:1.15rem;width:100%', onclick: () => openSite(s, { sameTab: true }) },
        L === 'en' ? 'Open the application form →' : L === 'hi' ? 'आवेदन फ़ॉर्म खोलें →' : 'ಅರ್ಜಿ ಪುಟ ತೆರೆಯಿರಿ · Open the form →')) : '',
    s.department && g.askReady ? el('div', { class: 'ready-box' },
      el('b', {}, needUi('readyQ', L)),
      el('div', { class: 'ready-row' },
        el('button', { type: 'button', class: 'btn primary', id: 'readyYes', onclick: () => readyAnswer(true) }, needUi('readyY', L)),
        el('button', { type: 'button', class: 'btn', id: 'readyNo', onclick: () => readyAnswer(false) }, needUi('readyN', L)))) : '',
    s.department && docs.length ? el('div', { class: 'g-docs' },
      el('div', { class: 'row' }, el('span', { class: 'label' }, `${needUi('docsNeeded', L)} · ${docs.length}`)),
      docs.map((d) => el('div', { class: 'g-doc' }, el('span', { class: 'ring0' }), d)),
      s.documents?.verified === false ? el('p', { class: 'note unverified' }, ui('docsConfirm')) : '') : '',
    !s.department && docs.length ? el('div', { class: 'g-docs' },
      el('div', { class: 'row' }, el('span', { class: 'label' }, `${ui('docsLabel')} · ${Math.min(g.doc + 1, docs.length)} / ${docs.length}`), el('span', { class: 'heard', style: 'margin:0' }, ui('sayNext'))),
      docs.map((d, i) => el('div', { class: `g-doc${i === g.doc ? ' now' : ''}`, onclick: () => { app.guide = { ...app.guide, doc: i }; renderGuide(); } },
        i < g.doc ? tick() : i === g.doc ? el('span', { class: 'dotorb' }) : el('span', { class: 'ring0' }),
        d)),
      s.documents?.verified === false ? el('p', { class: 'note unverified' }, ui('docsConfirm')) : '') : '',
    el('div', { class: 'g-actions' },
      s.form_url ? el('a', { class: 'btn primary', href: s.form_url, target: '_blank', rel: 'noopener' }, ui('fillWithMahiti')) : el('p', { class: 'note plain' }, ui('fillHint')),
      official ? el('button', { type: 'button', class: 'btn', style: 'background:var(--slab);color:var(--slab-ink);box-shadow:none', onclick: () => openSite(s) }, s.department ? `${needUi('open', L)} · ${new URL(official).hostname}` : ui('openOfficial')) : '',
      el('button', { type: 'button', class: 'btn', onclick: () => startClaim(L) }, needUi('claim', L))),
    app.guide.claimResult ? el('div', { class: 'claim-box' }, el('div', { class: 'verdict' }, app.guide.claimResult.head), el('p', {}, app.guide.claimResult.answer), app.guide.claimResult.source ? el('span', { class: 'g-src' }, `${needUi('sources', L)} · ${app.guide.claimResult.source}`) : el('span', { class: 'g-src' }, `${needUi('fromModel', L)} · ${needUi('confirm', L)}`)) : '',
    s.sources?.length ? el('p', { class: 'fine' }, `${needUi('sources', L)}: ${s.sources.join(' · ')}`) : '',
    el('p', { class: 'fine' }, s.department ? needUi('state', L) : ui('guideNote')),
  );
}

// ---------- My requests --------------------------------------------------

const STORE = 'mahiti.requests.v1';

function loadRequests() {
  try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch { return []; }
}

function saveRequests(list) {
  try { localStorage.setItem(STORE, JSON.stringify(list)); } catch { /* private mode: list stays in memory only */ }
}

function onFinal() {
  const d = app.state.draft;
  const list = loadRequests();
  if (!list.some((x) => x.id === d.id)) {
    const id = `${Date.now()}`;
    app.state = { ...app.state, draft: { ...d, id } };
    list.unshift({ id, savedOn: todayISO(), draft: { ...d, id } });
    saveRequests(list.slice(0, 50));
    // Anonymous count for the impact strip: language and seconds only.
    const seconds = app.startedAt ? Math.round((Date.now() - app.startedAt) / 1000) : null;
    if (!navigator.webdriver) fetch('/api/stat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event: 'draft_made', lang: d.lang, seconds }) }).catch(() => {});
  }
}

// A field changed by voice after the PDF was made: keep the saved copy in step.
function updateSaved(d) {
  if (!d?.id) return;
  const list = loadRequests();
  const item = list.find((x) => x.id === d.id);
  if (!item) return;
  item.draft = d;
  saveRequests(list);
}

function dayRing(left, total) {
  const late = left < 0;
  const used = late ? 100 : Math.max(0, Math.min(100, Math.round(((total - left) / total) * 100)));
  const color = late ? 'var(--late)' : 'var(--cobalt)';
  return el('div', { class: 'ring-days', style: `background: conic-gradient(${color} 0 ${used}%, #e6e3dc ${used}% 100%)`, 'aria-hidden': 'true' },
    el('span', { style: late ? 'color: var(--late)' : '' }, late ? `+${-left}` : String(left)));
}

function setItem(id, patch) {
  const list = loadRequests();
  const item = list.find((x) => x.id === id);
  if (!item) return null;
  Object.assign(item, patch);
  saveRequests(list);
  return item;
}

function downloadIcs(item) {
  const d = item.draft;
  const l = d.lang;
  const ics = icsFor(item, `RTI · ${titleOf(d, l)}`, {
    soon: t(UI, 'remSoon', l), soonBody: t(UI, 'remSoonBody', l),
    late: t(UI, 'remLate', l), lateBody: t(UI, 'remLateBody', l),
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `mahiti-rti-reminders-${item.id}.ics`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

function renderRequests() {
  const box = $('requestList');
  box.innerHTML = '';
  $('appealView').classList.add('hidden');
  const list = loadRequests();
  if (!list.length) { box.append(el('p', { class: 'empty' }, ui('noRequests'))); return; }
  const today = todayISO();
  for (const item of list) {
    const d = item.draft;
    const l = d.lang;
    const total = d.replyDays ?? 30;
    const tk = track(item, today);
    const office = officeShort(d.officeKey, l, { place: d.place, office: d.office[l] });
    const chip = (label, onclick) => el('button', { type: 'button', class: 'chip', onclick }, label);
    const filedRow = tk.filedKnown
      ? ''
      : el('div', { class: 'acts' },
        el('span', { class: 'meta', style: 'width:100%' }, ui('askFiled')),
        chip(ui('today'), () => { setItem(item.id, { filedOn: today }); renderRequests(); renderHome(); }),
        chip(ui('yesterday'), () => { setItem(item.id, { filedOn: addDays(today, -1) }); renderRequests(); renderHome(); }),
        el('input', { type: 'date', max: today, class: 'chip', 'aria-label': ui('askFiled'), onchange: (e) => { if (e.target.value) { setItem(item.id, { filedOn: e.target.value }); renderRequests(); renderHome(); } } }));
    const modeRow = tk.filedKnown && !item.mode
      ? el('div', { class: 'acts' },
        el('span', { class: 'meta', style: 'width:100%' }, ui('askMode')),
        chip(ui('modeOnline'), () => { setItem(item.id, { mode: 'online' }); renderRequests(); }),
        chip(ui('modePaper'), () => { setItem(item.id, { mode: 'paper' }); renderRequests(); }))
      : '';
    const regRow = tk.registrationDue
      ? el('div', { class: `note ${tk.registrationLate ? 'unverified' : 'plain'}`, style: 'margin-top:8px' },
        item.regNo ? `${ui('regNo')}: ${item.regNo}` : ui(tk.registrationLate ? 'regLate' : 'regDue', { date: formatDate(tk.registrationDue, app.lang) }),
        item.regNo ? '' : el('form', { class: 'text-row', style: 'margin-top:8px', onsubmit: (e) => { e.preventDefault(); const v = e.target.querySelector('input').value.trim(); if (v) { setItem(item.id, { regNo: v.slice(0, 40) }); renderRequests(); } } },
          el('input', { type: 'text', placeholder: ui('regNo'), 'aria-label': ui('regNo') }),
          el('button', { type: 'submit', class: 'btn primary small' }, ui('save'))))
      : '';
    box.append(el('div', { class: 'req' },
      dayRing(tk.left, total),
      el('div', { class: 'info' },
        el('span', { class: 'title' }, titleOf(d, l)),
        el('span', { class: 'meta' }, `${ui(tk.filedKnown ? 'filedOnShort' : 'savedOnShort')} ${formatDate(tk.filed, app.lang)} · ${office}${item.mode ? ` · ${ui(item.mode === 'paper' ? 'modePaper' : 'modeOnline')}` : ''}`),
        el('span', { class: `state${tk.late ? ' late' : ''}` }, tk.late ? ui('lateNoReply', { n: -tk.left }) : ui('daysLeft', { n: tk.left })),
        filedRow, modeRow, regRow,
        el('div', { class: 'acts' },
          el('button', { type: 'button', class: tk.late ? 'btn primary small' : 'btn', onclick: () => showAppeal(item) }, ui(tk.late ? 'appealNow' : 'noReply')),
          el('button', { type: 'button', class: 'btn', onclick: () => downloadIcs(item) }, ui('reminder')),
          el('button', { type: 'button', class: 'btn', onclick: () => downloadPdf('/api/pdf', { draft: d }, `RTI-${d.createdOn}.pdf`) }, 'PDF'),
          el('button', { type: 'button', class: 'btn danger', onclick: () => { saveRequests(loadRequests().filter((x) => x.id !== item.id)); renderRequests(); renderHome(); } }, ui('deleteReq'))))));
  }
}

// Voice on My requests: "ಮೇಲ್ಮನವಿ" opens the appeal for the most overdue
// request; "ನಿನ್ನೆ ಸಲ್ಲಿಸಿದೆ" / "ಕಚೇರಿಗೆ ಕೊಟ್ಟೆ" fill in the newest one.
function requestsSubmit(text) {
  const list = loadRequests();
  const today = todayISO();
  if (!text) return;
  $('heard').textContent = '';
  if (!list.length) { speak([ui('noRequests')]); return; }
  if (wantsAppeal(text)) {
    const ranked = [...list].sort((a, b) => track(a, today).left - track(b, today).left);
    const item = ranked[0];
    showAppeal(item, text);
    const l = item.draft.lang;
    const appeal = buildAppeal(item.draft, item.filedOn ?? item.savedOn);
    const prev = app.lang; app.lang = l;
    speak([t(UI, 'appealReadyTitle', l), t(SAY, 'appealIntro', l, { date: appeal.appealBy ? formatDate(appeal.appealBy, l) : '-' })]);
    app.lang = prev;
    return;
  }
  const target = list.find((x) => !x.filedOn) ?? list.find((x) => !x.mode) ?? list[0];
  const date = parseFiledOn(text, today);
  const mode = paperOrOnline(text);
  if (!date && !mode) { speak([ui('reqHelp')]); return; }
  const patch = {};
  if (date) patch.filedOn = date;
  if (mode) patch.mode = mode;
  const item = setItem(target.id, patch);
  renderRequests();
  renderHome();
  const tk = track(item, today);
  const lines = [ui('filedSaved', { date: formatDate(tk.filed, app.lang) })];
  if (!item.mode) lines.push(ui('askMode'));
  else if (tk.registrationDue && !item.regNo) lines.push(ui('regDue', { date: formatDate(tk.registrationDue, app.lang) }));
  speak(lines);
}

// The demo starts from a clean list with one overdue widow pension request,
// filed on paper 40 days ago. Open the app with ?seed=demo.
function seedDemo() {
  if (!app.rules) return;
  const today = todayISO();
  const filed = addDays(today, -40);
  const draft = buildDraft({
    lang: 'kn', question: 'ನನ್ನ ವಿಧವಾ ಪಿಂಚಣಿ ಮೂರು ತಿಂಗಳಿಂದ ನಿಂತಿದೆ', place: 'ಹೊಸಹಳ್ಳಿ ಗ್ರಾಮ, ಗುಬ್ಬಿ ತಾಲ್ಲೂಕು',
    period: 'ಆಗಸ್ಟ್ 2026 ರಿಂದ', name: 'ಸಿದ್ದಮ್ಮ', address: 'ಹೊಸಹಳ್ಳಿ, ಗುಬ್ಬಿ ತಾಲ್ಲೂಕು, ತುಮಕೂರು', bpl: true, today: filed,
  }, app.rules);
  const id = `demo-${Date.now()}`;
  saveRequests([{ id, savedOn: filed, filedOn: filed, mode: 'paper', regNo: 'RTI/TMK/2026/0412', draft: { ...draft, id } }]);
  history.replaceState(null, '', location.pathname);
  renderHome();
}

function showAppeal(item, said) {
  const d = item.draft;
  const l = d.lang;
  const filed = item.filedOn ?? item.savedOn;
  const appeal = buildAppeal(d, filed);
  const b = appeal.body[l] ?? appeal.body.en;
  const box = $('appealView');
  box.classList.remove('hidden');
  box.innerHTML = '';
  const intro = t(SAY, 'appealIntro', l, { date: appeal.appealBy ? formatDate(appeal.appealBy, l) : '-' });
  const toWho = b.to.replace(/^[^:]+:\s*/, '');
  box.append(
    el('span', { class: 'grab', 'aria-hidden': 'true' }),
    el('div', { class: 'who' },
      el('div', { class: 'mini-wrap' }, el('div', { class: 'orb' })),
      el('div', {},
        el('div', { class: 'said' }, `${ui('you')} · “${said ?? t(UI, 'appealWord', l)}”`),
        el('div', { class: 'done' }, t(UI, 'appealReadyTitle', l)))),
    el('div', { class: 'kv' },
      el('span', { class: 'k' }, t(UI, 'to', l)), el('span', {}, toWho),
      el('span', { class: 'k' }, t(UI, 'prayerShortLabel', l)), el('span', {}, t(UI, 'prayerShort', l)),
      el('span', { class: 'k' }, t(UI, 'lastDayLabel', l)), el('span', {}, `${appeal.appealBy ? formatDate(appeal.appealBy, l) : '-'} · s.19(1)`)),
    el('div', { class: 'btn-row2' },
      el('button', { type: 'button', class: 'btn primary small', onclick: () => downloadPdf('/api/appeal', { draft: d, filedOn: filed }, `RTI-First-Appeal-${filed}.pdf`) }, t(UI, 'appealPdf', l)),
      el('button', { type: 'button', class: 'btn dark', onclick: () => { const prev = app.lang; app.lang = l; speak([intro, b.to, b.prayer]); app.lang = prev; } }, t(UI, 'readAloud', l))),
    el('p', { class: 'sheet-note' }, b.portal ?? ''),
    el('details', { class: 'details' }, el('summary', { style: 'color: var(--slab-muted)' }, t(UI, 'fullText', l)), el('pre', {}, renderAppealText(appeal, l))),
  );
  box.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
}

// For tests, demos and the console.
window.mahiti = { app, submit, begin, speak, stopSpeaking, openRequests, seedDemo, openGuide, showAppeal, loadRequests, saveRequests, renderHome, promptFor: () => promptFor(app.state) };

boot();
