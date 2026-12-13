// Browser side: microphone, speech synthesis, screens.
// The conversation logic lives in shared/flow.js; this file only wires it
// to the Web Speech API (free, built into Chrome/Edge/Android) and the page.

import { start, handle, focusPoint, promptFor } from './shared/flow.js';
import { LANGS, UI, SAY, t } from './shared/i18n.js';
import { formatDate, todayISO, daysBetween, buildAppeal, renderText, renderAppealText, labels } from './shared/drafter.js';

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
};

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

// ---------- boot ----------------------------------------------------------

async function boot() {
  try {
    const res = await fetch('/api/rules');
    const data = await res.json();
    app.rules = data.rules;
    app.sources = data.sources;
    app.llm = data.llm;
  } catch {
    app.rules = null;
  }
  setModeNote();

  document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => begin(b.dataset.lang)));
  $('homeBtn').addEventListener('click', () => show('lang'));
  $('requestsBtn').addEventListener('click', () => { renderRequests(); show('requests'); });
  $('langBtn').addEventListener('click', cycleLang);
  $('micBtn').addEventListener('click', onMic);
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
}

function show(name) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('active', s.id === `screen-${name}`);
  $('dock').classList.toggle('hidden', name !== 'talk');
  if (name !== 'talk') { abortListening(); stopSpeaking(); }
  window.scrollTo({ top: 0 });
}

function setModeNote() {
  $('modeNote').textContent = `${ui('modeNote')}${SR ? '' : ` ${ui('noMic')}`}`;
}

function translateStatic() {
  document.documentElement.lang = app.lang;
  setModeNote();
  $('langBtn').textContent = LANGS[app.lang].label;
  document.querySelectorAll('[data-ui]').forEach((el) => { el.textContent = ui(el.dataset.ui); });
  $('textInput').placeholder = ui('typeHere');
  $('micBtn').setAttribute('aria-label', ui('tapToSpeak'));
  setStatus();
}

function cycleLang() {
  const order = ['kn', 'hi', 'en'];
  const next = order[(order.indexOf(app.lang) + 1) % order.length];
  if (app.state) {
    // Same as saying the language name.
    submit({ kn: 'Kannada', hi: 'Hindi', en: 'English' }[next], 1, { silentUser: true });
  } else {
    app.lang = next;
    translateStatic();
  }
}

// ---------- conversation -------------------------------------------------

function begin(lang) {
  app.lang = lang;
  translateStatic();
  $('log').innerHTML = '';
  $('draft').classList.add('hidden');
  const r = start(lang);
  app.state = r.state;
  show('talk');
  if (!SR) { notice(ui('noMic')); toggleText(true); }
  reply(r.say);
}

function submit(text, confidence, { silentUser = false } = {}) {
  if (!app.state) return;
  if (!silentUser && text) addMsg('user', text);
  const r = handle(app.state, { text, confidence }, { rules: app.rules });
  const prevLang = app.state.lang;
  app.state = r.state;
  if (app.state.lang !== prevLang) { app.lang = app.state.lang; translateStatic(); }
  if (r.effects.includes('stopSpeaking')) { stopSpeaking(); return; }
  if (r.effects.includes('showText')) toggleText(true);
  if (r.effects.includes('draftReady')) maybeImprove();
  app.lastChange = r.effects.includes('fieldChanged') ? r.change : null;
  if (app.lastChange && app.state.stage === 'final') updateSaved(app.state.draft);
  renderDraft();
  if (r.effects.includes('final')) onFinal();
  focusDraft();
  reply(r.say);
}

function reply(lines) {
  for (const l of lines) addMsg('app', l);
  $('caption').textContent = lines[lines.length - 1] ?? '';
  speak(lines, () => {
    if (app.autoListen && SR && app.state && app.state.stage !== 'final' && $('screen-talk').classList.contains('active')) startListening();
  });
}

function addMsg(kind, text) {
  const div = document.createElement('div');
  div.className = `msg ${kind}`;
  div.textContent = text;
  $('log').appendChild(div);
  if (!app.state?.draft) div.scrollIntoView({ block: 'end', behavior: 'smooth' });
  return div;
}

function notice(text) {
  addMsg('notice', text);
}

function toggleText(force) {
  const f = $('textForm');
  const showIt = force ?? f.classList.contains('hidden');
  f.classList.toggle('hidden', !showIt);
  if (showIt) $('textInput').focus({ preventScroll: true });
}

// ---------- speech out ---------------------------------------------------

function pickVoice(lang) {
  const voices = speechSynthesis.getVoices();
  const code = LANGS[lang].speech.toLowerCase();
  return voices.find((v) => v.lang.toLowerCase() === code)
    || voices.find((v) => v.lang.toLowerCase().startsWith(lang))
    || null;
}

function speak(lines, done) {
  if (!('speechSynthesis' in window) || !lines.length) { done?.(); return; }
  const voice = pickVoice(app.lang);
  if (!voice) {
    if (!app.voiceWarned[app.lang]) { app.voiceWarned[app.lang] = true; notice(ui('noVoice')); }
    done?.();
    return;
  }
  speechSynthesis.cancel();
  app.speaking = true;
  setStatus();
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
}

function stopSpeaking() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  app.speaking = false;
  setStatus();
}

// ---------- speech in ----------------------------------------------------

function onMic() {
  if (app.speaking) { stopSpeaking(); startListening(); return; }
  if (app.listening) { stopListening(); return; }
  if (!SR) { notice(ui('noMic')); toggleText(true); return; }
  startListening();
}

function startListening() {
  if (!SR || app.listening) return;
  const rec = new SR();
  rec.lang = LANGS[app.lang].speech;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.continuous = false;
  let finalText = '';
  let confidence = 1;
  let interimEl = null;
  let failedWith = null;

  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const r = e.results[i];
      if (r.isFinal) {
        finalText += r[0].transcript;
        confidence = r[0].confidence;
      } else {
        interim += r[0].transcript;
      }
    }
    const showText = (finalText + interim).trim();
    if (showText) {
      if (!interimEl) interimEl = addMsg('user interim', showText);
      else interimEl.textContent = showText;
    }
  };
  rec.onerror = (e) => {
    // 'no-speech' means silence: treat as not heard. Anything else is the
    // engine or the mic failing, which is not the user's fault.
    if (e.error !== 'no-speech') failedWith = e.error;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { notice(ui('noMic')); toggleText(true); app.autoListen = false; }
  };
  rec.onend = () => {
    app.listening = false;
    stopMeter();
    setStatus();
    interimEl?.remove();
    app.rec = null;
    if (rec._aborted) return;
    if (failedWith) {
      app.autoListen = false;
      if (failedWith !== 'not-allowed' && failedWith !== 'service-not-allowed') notice(ui('noMic'));
      toggleText(true);
      return;
    }
    submit(finalText.trim(), confidence);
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
  if (app.rec) app.rec.stop();
}

// Stop without submitting what was heard (a button was used instead).
function abortListening() {
  if (app.rec) { app.rec._aborted = true; app.rec.abort(); }
}

// A simple level meter so people can see the phone is hearing them.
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
      $('ring').style.setProperty('--level', String(1 + Math.min(rms * 4, 0.35)));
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
  if (!app.meter) return;
  cancelAnimationFrame(app.meter.raf);
  app.meter.stream.getTracks().forEach((tr) => tr.stop());
  app.meter.ctx.close();
  app.meter = null;
  $('ring').style.setProperty('--level', '1');
}

function setStatus() {
  const mic = $('micBtn');
  mic.classList.toggle('listening', app.listening);
  mic.classList.toggle('speaking', app.speaking);
  $('status').textContent = app.listening ? ui('listening') : app.speaking ? ui('speaking') : ui('tapToSpeak');
}

// ---------- the draft card -----------------------------------------------

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid);
  return e;
}

function renderDraft() {
  const s = app.state;
  const box = $('draft');
  const has = Boolean(s?.draft && ['review', 'final'].includes(s.stage));
  box.parentElement.classList.toggle('has-draft', has);
  if (!has) { box.classList.add('hidden'); return; }
  const d = s.draft;
  const l = s.lang;
  const L = labels(l);
  box.classList.remove('hidden');
  box.innerHTML = '';

  const points = el('ol', { class: 'points' }, d.points.map((p, i) => el('li', {
    class: s.stage === 'review' && i === s.reviewIndex ? 'current' : '',
    onclick: () => { abortListening(); const r = focusPoint(app.state, i); app.state = r.state; renderDraft(); reply(r.say); },
  },
  p.text[l] ?? p.text.en,
  p.edited ? el('span', { class: 'tag' }, `(${ui('edited')})`) : null,
  l !== 'en' && !p.edited ? el('span', { class: 'en' }, p.text.en) : null)));

  box.append(
    el('h2', {}, ui('draftTitle')),
    el('p', { class: 'doc-title' }, L.title),
    el('dl', {},
      el('div', {}, el('dt', {}, ui('to')), el('dd', {}, d.office[l] ?? d.office.en)),
      el('div', {}, el('dt', {}, ui('subject')), el('dd', {}, d.subject[l] ?? d.subject.en)),
      el('div', {}, el('dt', {}, ui('place')), el('dd', {}, d.place)),
      el('div', {}, el('dt', {}, ui('period')), el('dd', {}, d.period)),
      el('div', {}, el('dt', {}, ui('applicant')), el('dd', {}, `${d.applicant.name}, ${d.applicant.address}`)),
      el('div', {}, el('dt', {}, ui('infoSought')), el('dd', {}, points)),
      el('div', {}, el('dt', {}, ui('fee')), el('dd', {}, feeText(d, l)))),
    d.officeVerified ? '' : el('p', { class: 'warn-box' }, ui('officeCheck')),
    s.stage === 'review' ? el('p', { class: 'check-note' }, ui('checkNote')) : '',
  );

  if (s.stage === 'review') {
    // Buttons send the same command words a user would say.
    const cmd = (word) => () => { abortListening(); stopSpeaking(); addMsg('user', ui(word)); submit(word === 'add' ? 'add' : word, 1, { silentUser: true }); };
    box.append(el('div', { class: 'point-actions' },
      el('button', { type: 'button', class: 'chip', onclick: cmd('ok') }, ui('ok')),
      el('button', { type: 'button', class: 'chip', onclick: cmd('change') }, ui('change')),
      el('button', { type: 'button', class: 'chip', onclick: cmd('remove') }, ui('remove')),
      el('button', { type: 'button', class: 'chip', onclick: cmd('add') }, ui('add')),
      el('button', { type: 'button', class: 'solid accent', onclick: cmd('done') }, ui('done'))));
  }

  if (s.stage === 'final') {
    box.append(
      el('div', { class: 'due' },
        el('div', {}, el('span', {}, `${ui('replyDue')} (${ui('ifFiledToday')})`), el('br'), el('strong', {}, d.dueDate ? formatDate(d.dueDate, l) : '-')),
        el('span', {}, d.replyDays ? `${d.replyDays} ${l === 'kn' ? 'ದಿನ' : l === 'hi' ? 'दिन' : 'days'}` : '')),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'solid accent', onclick: () => downloadPdf('/api/pdf', { draft: d }, `RTI-${d.createdOn}.pdf`) }, ui('downloadPdf')),
        el('button', { type: 'button', class: 'outline', onclick: (e) => copyText(renderText(d, l === 'en' ? 'en' : l) + (l === 'en' ? '' : `\n\n---\n\n${renderText(d, 'en')}`), e.currentTarget) }, ui('copyText')),
        el('a', { class: 'outline', style: 'text-align:center;text-decoration:none;display:grid;place-items:center', href: `https://wa.me/?text=${encodeURIComponent(renderText(d, l))}`, target: '_blank', rel: 'noopener' }, ui('shareWhatsApp')),
        el('button', { type: 'button', class: 'outline', onclick: () => { renderRequests(); show('requests'); } }, ui('myRequests'))),
      sourcesBlock(d),
    );
  }
}

// Keep the point being read (or the deadline card) in view.
function focusDraft() {
  const target = app.state?.stage === 'final' ? document.querySelector('#draft .due') : document.querySelector('#draft li.current');
  target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function feeText(d, l) {
  if (d.bpl) return ui('bplYes');
  if (!d.fee.amount) return labels(l).feeUnknown;
  return `${l === 'en' ? 'Rs' : l === 'kn' ? 'ರೂ.' : 'रु.'} ${d.fee.amount}`;
}

function sourcesBlock(d) {
  const ids = new Set(['reply_days', 'life_liberty_hours', 'bpl_no_fee', 'first_appeal_days', 'deemed_refusal', 'ka_application_fee', 'ka_payment_modes_form_a', 'ka_bpl_exemption', 'ka_application_form', 'rti_online_portal', 'ka_online_portal']);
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
    const left = d.dueDate ? daysBetween(today, d.dueDate) : null;
    const late = left !== null && left < 0;
    box.append(el('div', { class: 'req' },
      el('h3', {}, d.subject[l] ?? d.subject.en),
      el('div', { class: 'meta' },
        `${ui('filedOn')}: ${formatDate(item.savedOn, app.lang)} · ${ui('replyDue')}: ${d.dueDate ? formatDate(d.dueDate, app.lang) : '-'} · `,
        left === null ? '' : el('span', { class: `count${late ? ' late' : ''}` }, late ? ui('overdue') : ui('daysLeft', { n: left }))),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'chip', onclick: () => downloadPdf('/api/pdf', { draft: d }, `RTI-${d.createdOn}.pdf`) }, ui('downloadPdf')),
        el('button', { type: 'button', class: late ? 'solid accent' : 'chip', onclick: () => showAppeal(item) }, ui('noReply')),
        el('button', { type: 'button', class: 'ghost', onclick: () => { saveRequests(loadRequests().filter((x) => x.id !== item.id)); renderRequests(); } }, ui('deleteReq')))));
  }
}

function showAppeal(item) {
  const d = item.draft;
  const l = d.lang;
  const appeal = buildAppeal(d, item.savedOn);
  const box = $('appealView');
  box.classList.remove('hidden');
  box.innerHTML = '';
  const intro = t(SAY, 'appealIntro', l, { date: appeal.appealBy ? formatDate(appeal.appealBy, l) : '-' });
  box.append(
    el('h2', {}, t(UI, 'appealTitle', l)),
    el('p', { class: 'doc-title' }, intro),
    el('pre', { style: 'white-space:pre-wrap;font:inherit;line-height:1.55;margin:0' }, renderAppealText(appeal, l)),
    el('div', { class: 'actions' },
      el('button', { type: 'button', class: 'solid accent', onclick: () => downloadPdf('/api/appeal', { draft: d, filedOn: item.savedOn }, `RTI-First-Appeal-${item.savedOn}.pdf`) }, t(UI, 'appealPdf', l)),
      el('button', { type: 'button', class: 'outline', onclick: () => { const prev = app.lang; app.lang = l; speak([intro, ...renderAppealText(appeal, l).split('\n').filter(Boolean).slice(2, 6)]); app.lang = prev; } }, t(UI, 'readAloud', l))),
  );
  box.scrollIntoView({ behavior: 'smooth' });
}

// For tests and debugging in the console.
window.mahiti = { app, submit, begin, promptFor: () => promptFor(app.state) };

boot();
