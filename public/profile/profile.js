// Mahiti Profile: tell Mahiti your details once (by voice, or from
// DigiLocker: a demo mock until DigiLocker approves Mahiti as a requester),
// hear each one read back, and keep them encrypted on this device.

import { createVault, indexedStore, mask, refuse, SENSITIVE } from '/profile/vault.js';
import { startDemo, tick, mountTicks, resetDemo } from '/shared/ticks.js';
import { transliterate, hasIndic, parseAmount, parseDate } from '/extension/lib/formkit.js';

const $ = (id) => document.getElementById(id);
// One language for all of Mahiti's pages (chosen on the welcome screen or here).
const EN = (() => { try { return localStorage.getItem('mahiti.lang') === 'en'; } catch { return false; } })();
const TX = (kn, en) => (EN ? en : kn);
for (const b of document.querySelectorAll('[data-plang]')) {
  b.setAttribute('aria-pressed', String((b.dataset.plang === 'en') === EN));
  b.addEventListener('click', () => { try { localStorage.setItem('mahiti.lang', b.dataset.plang); } catch { /* ignore */ } location.reload(); });
}
if (EN) {
  const set = (sel, text) => { for (const el of document.querySelectorAll(sel)) { const ic = el.querySelector('svg'); el.textContent = text; if (ic) el.prepend(ic, ' '); } };
  document.title = 'Mahiti · My profile';
  document.documentElement.lang = 'en';
  set('.brand', 'Mahiti');
  set('#pLabel', 'SIGN UP / PROFILE');
  set('main h1', 'Tell us once, it works for every form');
  set('main > p.fine', 'Your details stay only on this device, encrypted with your PIN. Nothing goes to Mahiti\'s server.');
  set('main > p.never', 'Mahiti never asks for your OTP, and never stores card numbers, CVV or PINs.');
  set('#voiceStart', 'Fill by voice');
  set('#who > .label', 'WHO IS USING THIS PHONE?');
  set('#demoFill', 'Fill with demo data');
  set('#typeToggle', 'Type instead');
  $('newName').placeholder = 'Name (e.g. Amma)';
  $('newPin').placeholder = 'New PIN (4-8 digits)';
  set('#create', 'Create profile');
  set('#unlock', 'Open');
  $('pin').placeholder = 'PIN';
  set('#digilocker', 'Connect DigiLocker (demo)');
  set('#speakIn', 'Say it');
  set('#askYes', 'Yes'); set('#askNo', 'No');
  set('#useInForms', 'Use in forms (name, district, taluk, income)');
  set('#lock', 'Lock'); set('#forget', 'Forget me');
  set('#sumListen', 'Say what to change'); set('#sumDone', 'Done');
  $('vtypeIn').placeholder = 'You can type';
  for (const el of document.querySelectorAll('.label, p.fine')) {
    const map = { 'ವಿವರ ಸೇರಿಸಿ · TWO WAYS IN': 'TWO WAYS IN', 'ಉಳಿಸಿದ ವಿವರ · SAVED (ENCRYPTED)': 'SAVED (ENCRYPTED)', 'ನಿಮ್ಮ ವಿವರಗಳು · YOUR DETAILS': 'YOUR DETAILS' };
    if (map[el.textContent.trim()]) el.textContent = map[el.textContent.trim()];
    if (/DigiLocker ನಿಜವಾದ/.test(el.textContent)) el.textContent = 'A real DigiLocker connection comes after their approval. This is sample data (demo).';
    if (/ಆಧಾರ್, ಬ್ಯಾಂಕ್ ಖಾತೆ ಗೂಢಲಿಪಿ/.test(el.textContent)) el.textContent = 'Aadhaar and bank account stay encrypted; before using them I read back only the last 4 digits.';
    if (/5 ನಿಮಿಷ/.test(el.textContent)) el.textContent = 'Locks itself after 5 minutes of no use.';
    if (/ಯಾವುದನ್ನಾದರೂ ಬದಲಿಸಲು/.test(el.textContent)) el.textContent = 'To change anything, say its name, e.g. "change address". Tap the speaker to hear it again.';
  }
  const f = document.querySelector('footer.unofficial'); if (f) f.innerHTML = f.innerHTML.replace(/^[^·]*·/, 'Unofficial helper ·');
}
const vault = createVault(indexedStore());
window.mahitiProfile = { vault };

const LABEL = {
  name: 'ಹೆಸರು', dob: 'ಜನ್ಮ ದಿನಾಂಕ', gender: 'ಲಿಂಗ', address: 'ವಿಳಾಸ', district: 'ಜಿಲ್ಲೆ', taluk: 'ತಾಲ್ಲೂಕು',
  aadhaar: 'ಆಧಾರ್', ration_card: 'ಪಡಿತರ ಚೀಟಿ', caste_certificate: 'ಜಾತಿ ಪ್ರಮಾಣ ಪತ್ರ', income_certificate: 'ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರ',
  annual_income: 'ವಾರ್ಷಿಕ ಆದಾಯ', bank_account: 'ಬ್ಯಾಂಕ್ ಖಾತೆ', ifsc: 'IFSC', marks: 'ಅಂಕಗಳು',
};
const INTERVIEW = [
  ['name', 'ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಹೇಳಿ.'], ['gender', 'ನೀವು ಮಹಿಳೆಯೇ ಪುರುಷರೇ?'], ['dob', 'ನಿಮ್ಮ ಜನ್ಮ ದಿನಾಂಕ ಹೇಳಿ. ಉದಾ: 12 ಮಾರ್ಚ್ 1984.'],
  ['address', 'ನಿಮ್ಮ ವಿಳಾಸ ಹೇಳಿ.'], ['district', 'ಯಾವ ಜಿಲ್ಲೆ?'], ['taluk', 'ಯಾವ ತಾಲ್ಲೂಕು?'],
  ['annual_income', 'ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ಎಷ್ಟು?'], ['bank_account', 'ಬ್ಯಾಂಕ್ ಖಾತೆ ಸಂಖ್ಯೆ ಹೇಳಿ. ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಅಲ್ಲ.'], ['ifsc', 'ಬ್ಯಾಂಕಿನ IFSC ಕೋಡ್ ಹೇಳಿ.'],
];
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const quiet = new URLSearchParams(location.search).has('browservoice');
let audio = null;

async function speak(text, lang = 'kn') {
  try { audio?.pause(); speechSynthesis?.cancel(); } catch { /* ignore */ }
  if (!quiet) {
    try {
      const r = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang }) });
      if (r.ok) { audio = new Audio(URL.createObjectURL(await r.blob())); await audio.play(); return; }
    } catch { /* fall back */ }
  }
  try { const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('kn')); if (v) { const u = new SpeechSynthesisUtterance(text); u.voice = v; window.__u = u; speechSynthesis.speak(u); } } catch { /* text is shown */ }
}
function listen(onText) {
  if (!SR) return;
  const rec = new SR();
  rec.lang = 'kn-IN';
  rec.onresult = (e) => onText(e.results[0][0].transcript);
  try { rec.start(); } catch { /* typed box works */ }
}

// ---------- people ----------
let chosen = null;
async function renderPeople() {
  const box = $('people');
  box.innerHTML = '';
  for (const p of await vault.people()) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn'; b.textContent = p.label;
    b.addEventListener('click', () => { chosen = p.id; $('unlockBox').hidden = false; $('newPerson').hidden = true; $('pin').focus(); });
    box.appendChild(b);
  }
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'btn'; add.textContent = TX('+ ಹೊಸ ವ್ಯಕ್ತಿ', '+ New person');
  add.addEventListener('click', () => { $('newPerson').hidden = false; $('unlockBox').hidden = true; $('newName').focus(); });
  box.appendChild(add);
}

function showOpen() {
  const on = vault.isUnlocked();
  $('open').hidden = !on;
  $('who').hidden = on;
  if (on) renderList();
}

async function renderList() {
  const box = $('list');
  box.innerHTML = '';
  const all = await vault.all();
  const keys = Object.keys(all);
  if (!keys.length) { box.textContent = TX('ಇನ್ನೂ ಏನೂ ಇಲ್ಲ.', 'Nothing yet.'); return; }
  for (const k of keys) {
    const a = document.createElement('span'); a.className = 'k'; a.textContent = LABEL[k] ?? k;
    const b = document.createElement('span'); b.textContent = SENSITIVE.has(k) ? mask(k, all[k]) : all[k];
    box.append(a, b);
  }
}

// ---------- read back each value for a yes before saving ----------
let queue = [];
function askNext() {
  const item = queue.shift();
  if (!item) { $('ask').hidden = true; renderList(); speak('ಎಲ್ಲಾ ಉಳಿಸಿದೆ.'); return; }
  $('ask').hidden = false;
  $('askIn').hidden = !item.question;
  $('askIn').value = '';
  $('askStep').textContent = LABEL[item.field] ?? item.field;
  if (item.question) {
    $('askQ').textContent = item.question;
    $('askV').textContent = '';
    speak(item.question);
    setTimeout(() => listen((t) => heard(item, t)), 2200);
    $('askYes').onclick = () => { const v = $('askIn').value.trim(); if (v) heard(item, v); };
    $('askNo').onclick = () => askNext();
    return;
  }
  const shown = SENSITIVE.has(item.field) ? mask(item.field, item.value) : item.value;
  const q = SENSITIVE.has(item.field) ? `${LABEL[item.field]} ಕೊನೆಯ 4 ಅಂಕೆ ${String(item.value).replace(/\D/g, '').slice(-4)}. ಉಳಿಸಲೇ?` : `${LABEL[item.field]}: ${item.value}. ಸರಿಯೇ?`;
  $('askQ').textContent = q;
  $('askV').textContent = shown;
  speak(q);
  const yes = async () => {
    try { await vault.put(item.field, item.value); } catch (e) { speak(e.message === 'looks-like-card' ? 'ಇದು ಕಾರ್ಡ್ ಸಂಖ್ಯೆಯಂತೆ ಇದೆ. ಉಳಿಸುವುದಿಲ್ಲ.' : 'ಇದನ್ನು ಉಳಿಸಲು ಆಗಲಿಲ್ಲ.'); }
    askNext();
  };
  $('askYes').onclick = yes;
  $('askNo').onclick = () => askNext();
  setTimeout(() => listen((t) => (/ಹೌದು|ಸರಿ|ಉಳಿಸಿ|yes/i.test(t) ? yes() : /ಬೇಡ|ಇಲ್ಲ|no/i.test(t) ? askNext() : null)), 2600);
}

// A spoken answer becomes the value to read back.
function heard(item, text) {
  let v = String(text).trim();
  if (item.field === 'name' || item.field === 'address' || item.field === 'district' || item.field === 'taluk') v = hasIndic(v) ? transliterate(v) : v;
  if (item.field === 'gender') v = /ಮಹಿಳೆ|ಹೆಣ್ಣು|female|woman/i.test(v) ? 'Female' : /ಪುರುಷ|ಗಂಡು|male|man/i.test(v) ? 'Male' : v;
  if (item.field === 'dob') v = parseDate(v) ?? v;
  if (item.field === 'annual_income') { const n = parseAmount(v); if (n) v = String(n); }
  if (item.field === 'bank_account' || item.field === 'ifsc') v = v.replace(/\s/g, '').toUpperCase();
  if (refuse(item.field, v) === 'looks-like-card') { speak('ಇದು ಕಾರ್ಡ್ ಸಂಖ್ಯೆಯಂತೆ ಇದೆ. ಖಾತೆ ಸಂಖ್ಯೆ ಹೇಳಿ.'); queue.unshift(item); askNext(); return; }
  queue.unshift({ field: item.field, value: v });
  askNext();
}

// ---------- wiring ----------
$('create').addEventListener('click', async () => {
  try { await vault.create($('newName').value.trim() || 'ನಾನು', $('newPin').value.trim()); $('msg').textContent = ''; showOpen(); speak('ಪ್ರೊಫೈಲ್ ಸಿದ್ಧ. DigiLocker ನಿಂದ ಅಥವಾ ಮಾತಿನಲ್ಲಿ ವಿವರ ಸೇರಿಸಿ.'); } catch { $('msg').textContent = 'PIN 4 ರಿಂದ 8 ಅಂಕೆ ಇರಬೇಕು.'; }
});
$('unlock').addEventListener('click', async () => {
  try {
    await vault.unlock(chosen, $('pin').value.trim()); $('pin').value = ''; $('msg').textContent = ''; showOpen();
    // Logged in from the welcome screen: back to Mahiti, which asks what you need.
    if (new URLSearchParams(location.search).get('start') === 'login') {
      try {
        const a = await vault.all();
        localStorage.setItem('mahiti.profile.v1', JSON.stringify({ consent: true, values: { name: a.name, district: a.district, taluk: a.taluk, gender: /female/i.test(a.gender ?? '') ? 'female' : a.gender ? 'male' : undefined, income: a.annual_income ? Number(a.annual_income) : undefined } }));
      } catch { /* keep going */ }
      $('msg').textContent = TX('ಲಾಗಿನ್ ಆಗಿದೆ. ಮಾಹಿತಿಗೆ ಹೋಗುತ್ತಿದ್ದೇನೆ…', 'Logged in. Going to Mahiti…');
      setTimeout(() => { location.href = `/?from=profile${quiet ? '&browservoice' : ''}`; }, 900);
    }
  } catch { $('msg').textContent = TX('PIN ತಪ್ಪು.', 'Wrong PIN.'); }
});
$('lock').addEventListener('click', () => { vault.lock(); showOpen(); renderPeople(); });
$('forget').addEventListener('click', async () => {
  if ($('forget').dataset.sure !== '1') { $('forget').dataset.sure = '1'; $('forget').textContent = TX('ಖಚಿತವೇ? ಮತ್ತೆ ಒತ್ತಿ', 'Sure? Tap again'); return; }
  await vault.forget(); try { localStorage.removeItem('mahiti.profile.v1'); } catch { /* ignore */ }
  $('forget').dataset.sure = ''; $('forget').textContent = TX('ನನ್ನನ್ನು ಮರೆತುಬಿಡಿ', 'Forget me');
  showOpen(); renderPeople(); speak('ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಅಳಿಸಿದೆ.');
});
$('digilocker').addEventListener('click', () => window.open('/profile/digilocker-demo.html', 'digilocker', 'width=520,height=720'));
$('speakIn').addEventListener('click', () => { queue = INTERVIEW.map(([field, question]) => ({ field, question })); askNext(); });
$('useInForms').addEventListener('click', async () => {
  const a = await vault.all();
  const values = {};
  if (a.name) values.name = a.name;
  if (a.district) values.district = a.district;
  if (a.taluk) values.taluk = a.taluk;
  if (a.annual_income) values.income = Number(a.annual_income);
  if (a.gender) values.gender = /female/i.test(a.gender) ? 'female' : 'male';
  try { localStorage.setItem('mahiti.profile.v1', JSON.stringify({ consent: true, values })); } catch { /* ignore */ }
  speak('ಹೆಸರು, ಜಿಲ್ಲೆ, ತಾಲ್ಲೂಕು, ಆದಾಯ ಅರ್ಜಿಗಳಲ್ಲಿ ಬಳಸಲು ಸಿದ್ಧ. ಆಧಾರ್ ಮತ್ತು ಖಾತೆ ಗೂಢಲಿಪಿಯಲ್ಲೇ ಇರುತ್ತವೆ.');
});

function takeDigiLocker(data) {
  if (!vault.isUnlocked() || !data) return;
  queue = ['name', 'dob', 'gender', 'address', 'district', 'taluk', 'aadhaar', 'caste_certificate', 'income_certificate', 'annual_income']
    .filter((f) => data[f]).map((f) => ({ field: f, value: String(data[f]) }));
  speak('DigiLocker ನಿಂದ ಮಾದರಿ ವಿವರಗಳು ಬಂದಿವೆ. ಒಂದೊಂದಾಗಿ ಓದುತ್ತೇನೆ.');
  setTimeout(askNext, 2500);
}
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.type === 'mahiti-digilocker-demo') takeDigiLocker(e.data.data); });
setInterval(() => { if (!$('open').hidden && !vault.isUnlocked()) { showOpen(); renderPeople(); } }, 3000);

window.mahitiProfile.takeDigiLocker = takeDigiLocker;
window.mahitiProfile.renderList = renderList;
window.mahitiProfile.askNext = askNext;
renderPeople();
showOpen();


// ---------- demo profile ----------
// One tap makes a complete SAMPLE profile (clearly demo: sample Aadhaar
// that passes the checksum, test bank numbers) and goes to the main app.
export const DEMO_PROFILE = {
  name: 'Siddamma (DEMO)', name_kn: 'ಸಿದ್ದಮ್ಮ (ಡೆಮೊ)', father_name: 'Ningappa', dob: '1958-06-01', gender: 'Female',
  address: 'Hosahalli, Gubbi taluk, Tumakuru district', district: 'Tumakuru', taluk: 'Gubbi',
  aadhaar: '999980187777', ration_card: 'DEMO-BPL-000123', annual_income: '60000',
  bank_account: '123456784521', ifsc: 'SBIN0012345', mobile: '9845012345',
};
export const DEMO_PIN = '1234';
$('demoFill').addEventListener('click', async () => {
  // A fresh demo every time: clears the last run (ticks, Recent, requests).
  resetDemo();
  const ids = (await vault.people()).filter((p) => p.label === 'ಸಿದ್ದಮ್ಮ (ಡೆಮೊ)').map((p) => p.id);
  for (const id of ids) await vault.forget(id).catch(() => {});
  await vault.create('ಸಿದ್ದಮ್ಮ (ಡೆಮೊ)', DEMO_PIN);
  for (const [k, v] of Object.entries(DEMO_PROFILE)) await vault.put(k, v);
  try {
    localStorage.setItem('mahiti.profile.v1', JSON.stringify({ consent: true, demo: true, values: { name: DEMO_PROFILE.name, district: 'Tumakuru', taluk: 'Gubbi', income: 60000, gender: 'female', village: 'Hosahalli' } }));
  } catch { /* ignore */ }
  startDemo(); mountTicks(); tick('profile');
  try { localStorage.removeItem('mahiti.recent.v1'); } catch { /* ignore */ }
  $('msg').textContent = TX('ಡೆಮೊ ಪ್ರೊಫೈಲ್ ಸಿದ್ಧ (PIN 1234). ಮಾಹಿತಿಗೆ ಹೋಗುತ್ತಿದ್ದೇನೆ…', 'Demo profile ready (PIN 1234). Going to Mahiti…');
  setTimeout(() => { location.href = `/?from=profile${quiet ? '&browservoice' : ''}`; }, 700);
});

// Arrived from the sign-up card on the home screen.
{
  const start = new URLSearchParams(location.search).get('start');
  if (start === 'demo') setTimeout(() => $('demoFill').click(), 300);
  // Voice needs a tap on this page (browser rule), so the button is pointed out.
  const en = (() => { try { return localStorage.getItem('mahiti.lang') === 'en'; } catch { return false; } })();
  if (start === 'new') {
    for (const id of ['voiceStart', 'demoFill']) { $(id).style.outline = '4px solid #2f5bff'; $(id).style.outlineOffset = '4px'; }
    speak(en ? "Let's create your profile. Tap Fill by voice, or for the demo, tap Fill with demo data." : 'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಮಾಡೋಣ. ಮಾತಿನಲ್ಲಿ ತುಂಬಲು ಮೇಲಿನ ಗುಂಡಿ ಒತ್ತಿ. ಡೆಮೊಗಾಗಿ, ಡೆಮೊ ವಿವರಗಳ ಗುಂಡಿ ಒತ್ತಿ.', en ? 'en' : 'kn');
  }
  if (start === 'login') speak(en ? 'Tap your name and type your PIN.' : 'ನಿಮ್ಮ ಹೆಸರನ್ನು ಒತ್ತಿ, ನಿಮ್ಮ PIN ಹಾಕಿ.', en ? 'en' : 'kn');
  if (en) { document.querySelector('.brand').textContent = 'Mahiti'; document.querySelector('header .label').textContent = 'SIGN UP / PROFILE'; }
  if (start === 'voice') { $('voiceStart').focus(); $('voiceStart').style.outline = '4px solid #2f5bff'; $('voiceStart').style.outlineOffset = '4px'; }
}
