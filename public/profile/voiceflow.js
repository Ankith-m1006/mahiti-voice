// Voice-first profile: an elderly person who cannot type builds the whole
// profile by speaking. One question at a time, every answer read back for
// a ಹೌದು, ಬೇಡ / ಮುಂದೆ skips, names offered as 3 spellings, numbers read
// back in groups and checked, then a large-print summary that can be
// changed by voice. Saved only on this device, encrypted (vault.js).

import { nameCandidates, pickNumber, spokenDigits, groupDigits, checkNumber, spokenIfsc, ifscValid, spokenDate, showDate } from '/profile/voicekit.js';
import { mask, refuse, SENSITIVE } from '/profile/vault.js';
import { transliterate, hasIndic } from '/extension/lib/formkit.js';
import { shouldCheck, mergeHeard } from '/shared/ears.js';
import { turnLooksIncomplete } from '/shared/lexicon.js';
import { icon, withIcon } from '/shared/icons.js';
import { earsOn, startClip, askEars } from '/shared/earsclient.js';

const $ = (id) => document.getElementById(id);
const vault = () => window.mahitiProfile.vault;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const quiet = new URLSearchParams(location.search).has('browservoice');
const KN_DIGIT = ['ಸೊನ್ನೆ', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು'];
const YES = /ಹೌದು|ಸರಿ|ಹಾಂ|yes|ok|हाँ|हां/i;
const NO = /ಇಲ್ಲ|ತಪ್ಪು|no\b|wrong|नहीं/i;
const SKIP = /^(ಬೇಡ|ಮುಂದೆ|ಮುಂದಿನದು|skip|next|ಬಿಡಿ)$/i;

// ---------- speaking and listening that can be awaited ----------
let audio = null;
function say(text) {
  return new Promise((resolve) => {
    $('vq').textContent = text;
    try { audio?.pause(); speechSynthesis?.cancel(); } catch { /* ignore */ }
    const browser = () => {
      try {
        const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith('kn'));
        if (!v) return resolve();
        const u = new SpeechSynthesisUtterance(text);
        u.voice = v; u.lang = v.lang; u.onend = resolve; u.onerror = resolve;
        window.__mahitiU = u;
        speechSynthesis.speak(u);
      } catch { resolve(); }
    };
    if (quiet) return browser();
    fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang: 'kn' }) })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => { audio = new Audio(URL.createObjectURL(b)); audio.onended = resolve; audio.onerror = resolve; return audio.play(); })
      .catch(browser);
  });
}

let pending = null; // resolves the current hear() with { text, alts }
// kind: 'name' | 'number' | 'ifsc' | 'address' | null. For those kinds the
// same turn is also checked by the second listening layer.
// Mahiti, not Chrome, decides when the person has finished: Chrome keeps
// listening through pauses, and the turn ends after a quiet moment. For
// numbers it waits until the expected digits are in (or 4 s of quiet), so
// a gap in the middle of an Aadhaar number does not cut it off.
function hearChrome({ expectDigits = 0, number = false } = {}) {
  return new Promise((resolve) => {
    pending = resolve;
    withIcon($('vheard'), 'mic', '…');
    if (!SR) return;
    const rec = new SR();
    rec.lang = 'kn-IN';
    rec.maxAlternatives = 4;
    rec.interimResults = true;
    rec.continuous = true;
    let finals = '';
    let alts = [];
    let segs = 0;
    let conf = 1;
    let timer = 0;
    const started = Date.now();
    const finish = () => { clearTimeout(timer); try { rec.stop(); } catch { /* ended */ } };
    const plan = (heard) => {
      clearTimeout(timer);
      let wait;
      if (!heard) wait = 8000;
      else if (expectDigits) wait = spokenDigits(heard).length >= expectDigits ? 700 : 4000;
      else if (number) wait = 3000;
      else wait = turnLooksIncomplete(heard) ? 2800 : 1500;
      timer = setTimeout(finish, Date.now() - started > 30000 ? 0 : wait);
    };
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const r = e.results[i];
        if (r.isFinal) { finals = `${finals} ${r[0].transcript}`.trim(); alts = Array.from(r).map((a) => a.transcript.trim()); conf = r[0].confidence; segs += 1; } else interim += r[0].transcript;
      }
      const heard = `${finals} ${interim}`.trim();
      $('vheard').textContent = `ನೀವು · “${heard}”`;
      plan(heard);
    };
    rec.onend = () => {
      clearTimeout(timer);
      if (pending !== resolve) return;
      pending = null;
      resolve({ text: finals, alts: segs <= 1 && alts.length ? alts : [finals], confidence: conf });
    };
    rec.onerror = () => {};
    plan('');
    try { rec.start(); window.__mahitiRec = rec; } catch { /* typed box or buttons */ }
  });
}

async function hear(kind = null, opts = {}) {
  const layer = kind && (await earsOn());
  const clip = layer ? await startClip() : null;
  const h = await hearChrome({ number: kind === 'number', ...opts });
  if (!clip) return h;
  const blob = await clip.stop();
  if (h.typed || !shouldCheck({ field: kind, confidence: h.confidence, chromeText: h.text })) return h;
  const r = await askEars(blob, kind);
  const m = mergeHeard({ chrome: h.text, ears: r?.text, field: kind, prompt: r?.prompt });
  if (m.status === 'agree') { $('vheard').replaceChildren(`ನೀವು · “${h.text}” `, icon('check'), ' checked twice'); return h; }
  if (m.status === 'ears-only') return { text: m.use, alts: [m.use] };
  if (m.status !== 'differ') return h;
  // Names: the second spelling joins the spelling cards.
  if (kind === 'name') return { ...h, alts: [...h.alts, m.choices[1]] };
  // Anything else: do not guess; ask which one.
  const box = $('vcards');
  box.innerHTML = '';
  m.choices.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'vcard'; b.innerHTML = `<span class="no">${i + 1}</span><span class="kn"></span>`; b.querySelector('.kn').textContent = c; b.addEventListener('click', () => answer(String(i + 1))); box.appendChild(b); });
  await say(`ನಾನು ಎರಡು ರೀತಿ ಕೇಳಿದೆ. ಒಂದು: ${m.choices[0]}. ಎರಡು: ${m.choices[1]}. ಯಾವುದು ಸರಿ?`);
  const n = pickNumber((await hearChrome()).text);
  box.innerHTML = '';
  return { text: m.choices[(n || 1) - 1] ?? m.choices[0], alts: [m.choices[(n || 1) - 1] ?? m.choices[0]] };
}
function answer(text) { // from a button or the typed box
  try { window.__mahitiRec?.abort(); } catch { /* ignore */ }
  const p = pending; pending = null;
  p?.({ text, alts: [text], typed: true });
}

function buttons(list) {
  const box = $('vbtns');
  box.innerHTML = '';
  for (const [label, value, cls] of list) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `btn ${cls ?? ''}`; b.textContent = label;
    b.addEventListener('click', () => answer(value));
    box.appendChild(b);
  }
}
const YN = () => buttons([['ಹೌದು', 'ಹೌದು', 'primary'], ['ಇಲ್ಲ', 'ಇಲ್ಲ', ''], ['ಬೇಡ', 'ಬೇಡ', 'dark']]);
const SKIPONLY = () => buttons([['ಬೇಡ · skip', 'ಬೇಡ', 'dark']]);

function clearStage() { $('vread').textContent = ''; $('vcards').innerHTML = ''; $('vheard').textContent = ''; }

async function askYes(q) {
  for (let n = 0; n < 3; n += 1) {
    YN();
    await say(q);
    const { text } = await hear();
    if (SKIP.test(text.trim())) return 'skip';
    if (YES.test(text) && !NO.test(text)) return 'yes';
    if (NO.test(text)) return 'no';
  }
  return 'skip';
}

const digitWords = (d) => d.split('').map((c) => KN_DIGIT[Number(c)] ?? c).join(' ');

// ---------- one field at a time ----------
async function askName(field, question) {
  for (let round = 0; round < 3; round += 1) {
    clearStage(); SKIPONLY();
    await say(question);
    const h = await hear('name');
    if (!h.text) continue;
    if (SKIP.test(h.text.trim())) return null;
    let model = [];
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
      model = (await (await fetch('/api/name-variants', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ heard: h.alts }), signal: ctl.signal })).json()).candidates ?? [];
      clearTimeout(t);
    } catch { model = []; }
    // Spelled letter by letter ("ಎಸ್ ಐ ಡಿ ...")?
    const spelled = spokenIfsc(h.text);
    const cands = /^[A-Z]{3,}$/.test(spelled) && h.text.trim().split(/\s+/).length >= 3
      ? [{ kn: hasIndic(h.text) ? '' : '', en: spelled.charAt(0) + spelled.slice(1).toLowerCase() }]
      : nameCandidates(h.alts, model);
    const box = $('vcards');
    box.innerHTML = '';
    cands.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'vcard';
      b.innerHTML = `<span class="no">${i + 1}</span><span><span class="kn"></span><span class="en"></span></span>`;
      b.querySelector('.kn').textContent = c.kn || transliterate(c.en);
      b.querySelector('.en').textContent = c.en;
      b.addEventListener('click', () => answer(String(i + 1)));
      box.appendChild(b);
    });
    buttons([['ಯಾವುದೂ ಅಲ್ಲ', 'ಯಾವುದೂ ಅಲ್ಲ', ''], ['ಬೇಡ · skip', 'ಬೇಡ', 'dark']]);
    const read = cands.map((c, i) => `${KN_DIGIT[i + 1]}: ${c.kn || c.en}, ${c.en.split('').join(' ')}`).join('. ');
    await say(cands.length > 1 ? `ನಿಮ್ಮ ಹೆಸರು ಯಾವುದು? ${read}. ಒಂದು, ಎರಡು ಅಥವಾ ಮೂರು?` : `${read}. ಇದೇನಾ? ಒಂದು ಎನ್ನಿ.`);
    const pick = await hear();
    if (SKIP.test(pick.text.trim())) return null;
    const n = pickNumber(pick.text);
    if (n && cands[n - 1]) {
      const c = cands[n - 1];
      await save(field, c.en);
      if (field === 'name' && c.kn) await save('name_kn', c.kn);
      return c.en;
    }
    question = 'ಸರಿ, ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ. ಅಥವಾ ಅಕ್ಷರ ಅಕ್ಷರವಾಗಿ ಹೇಳಿ: ಎಸ್, ಐ, ಡಿ…';
  }
  return null;
}

const NEED = { aadhaar: 12, mobile: 10 };
async function askNumber(field, kind, question) {
  let digits = '';
  for (let round = 0; round < 6; round += 1) {
    clearStage(); SKIPONLY();
    if (digits) $('vread').textContent = groupDigits(digits, kind).join(' ');
    await say(question);
    const need = NEED[kind] ? NEED[kind] - digits.length : 0;
    const h = await hear('number', { expectDigits: need });
    if (SKIP.test(h.text.trim())) return null;
    if (/ತಪ್ಪು|ಮತ್ತೆ|wrong|again|restart/i.test(h.text) && !spokenDigits(h.text)) { digits = ''; question = 'ಸರಿ, ಮೊದಲಿನಿಂದ ಹೇಳಿ. ನಾಲ್ಕು ನಾಲ್ಕು ಅಂಕೆಯಾಗಿ, ನಿಧಾನವಾಗಿ.'; continue; }
    digits += spokenDigits(h.text);
    const c = checkNumber(kind, digits);
    if (!c.ok && c.reason === 'short') {
      $('vread').textContent = groupDigits(digits, kind).join(' ');
      question = `ಇದುವರೆಗೆ ಕೇಳಿದ್ದು: ${groupDigits(digits, kind).map(digitWords).join('; ')}. ಇನ್ನೂ ${c.missing} ಅಂಕೆ ಹೇಳಿ. ತಪ್ಪಾಗಿದ್ದರೆ ಮತ್ತೆ ಎನ್ನಿ.`;
      continue;
    }
    if (!c.ok) { digits = ''; question = c.reason === 'long' ? 'ಹೆಚ್ಚು ಅಂಕೆ ಕೇಳಿಸಿತು. ದಯವಿಟ್ಟು ಮೊದಲಿನಿಂದ, ನಾಲ್ಕು ನಾಲ್ಕು ಅಂಕೆಯಾಗಿ ಹೇಳಿ.' : c.reason === 'checksum' ? 'ಈ ಆಧಾರ್ ಸಂಖ್ಯೆ ಸರಿ ಕಾಣುತ್ತಿಲ್ಲ; ಒಂದು ಅಂಕೆ ತಪ್ಪಿರಬಹುದು. ದಯವಿಟ್ಟು ಮೊದಲಿನಿಂದ ನಿಧಾನವಾಗಿ ಹೇಳಿ.' : 'ಈ ಸಂಖ್ಯೆ ಸರಿ ಕಾಣುತ್ತಿಲ್ಲ. ಮತ್ತೆ ಹೇಳಿ.'; continue; }
    if (refuse(field, digits) === 'looks-like-card') { digits = ''; question = 'ಇದು ಕಾರ್ಡ್ ಸಂಖ್ಯೆಯಂತೆ ಇದೆ. ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಉಳಿಸುವುದಿಲ್ಲ. ಖಾತೆ ಸಂಖ್ಯೆ ಹೇಳಿ.'; continue; }
    const groups = groupDigits(digits, kind);
    $('vread').textContent = groups.join(' ');
    const yes = await askYes(`${groups.map(digitWords).join('; ')}. ಸರಿಯೇ?`);
    if (yes === 'yes') { await save(field, digits); return digits; }
    if (yes === 'skip') return null;
    digits = ''; question = 'ಸರಿ, ಮೊದಲಿನಿಂದ ಹೇಳಿ. ನಾಲ್ಕು ನಾಲ್ಕು ಅಂಕೆಯಾಗಿ, ನಿಧಾನವಾಗಿ.';
  }
  return null;
}

async function askDate(field, question) {
  for (let round = 0; round < 3; round += 1) {
    clearStage(); SKIPONLY();
    await say(question);
    const h = await hear();
    if (SKIP.test(h.text.trim())) return null;
    const iso = spokenDate(h.text);
    if (!iso) { question = 'ದಿನಾಂಕ ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಿನ, ತಿಂಗಳು, ವರ್ಷ ಹೇಳಿ. ಉದಾ: ಹದಿನೈದು ಆಗಸ್ಟ್ ಸಾವಿರದ ಒಂಬೈನೂರ ಐವತ್ತು.'; continue; }
    $('vread').textContent = showDate(iso);
    const yes = await askYes(`${new Intl.DateTimeFormat('kn-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))}. ಸರಿಯೇ?`);
    if (yes === 'yes') { await save(field, iso); return iso; }
    if (yes === 'skip') return null;
    question = 'ಸರಿ, ಮತ್ತೆ ಹೇಳಿ.';
  }
  return null;
}

let banks = null;
async function askIfsc(field, question) {
  if (!banks) { try { banks = (await (await fetch('/api/ifsc-banks')).json()).banks; } catch { banks = {}; } }
  for (let round = 0; round < 3; round += 1) {
    clearStage(); SKIPONLY();
    await say(question);
    const h = await hear('ifsc');
    if (SKIP.test(h.text.trim())) return null;
    const code = spokenIfsc(h.text);
    $('vread').textContent = code;
    if (!ifscValid(code)) { question = 'IFSC ನಲ್ಲಿ 11 ಅಕ್ಷರ: ಮೊದಲು 4 ಅಕ್ಷರ, ನಂತರ ಸೊನ್ನೆ, ನಂತರ 6. ಪಾಸ್‌ಬುಕ್ ನೋಡಿ ಮತ್ತೆ ಹೇಳಿ.'; continue; }
    const bank = banks[code.slice(0, 4)];
    const yes = await askYes(`${code.split('').join(' ')}. ${bank ? `${bank}. ಶಾಖೆಯನ್ನು ಪಾಸ್‌ಬುಕ್‌ನಲ್ಲಿ ನೋಡಿ.` : ''} ಸರಿನಾ?`);
    if (yes === 'yes') { await save(field, code); return code; }
    if (yes === 'skip') return null;
    question = 'ಸರಿ, ಮತ್ತೆ ಅಕ್ಷರ ಅಕ್ಷರವಾಗಿ ಹೇಳಿ.';
  }
  return null;
}

async function askCode(field, question) { // certificate / ration card numbers: letters and digits
  for (let round = 0; round < 3; round += 1) {
    clearStage(); SKIPONLY();
    await say(question);
    const h = await hear();
    if (SKIP.test(h.text.trim())) return null;
    const code = spokenIfsc(h.text) || spokenDigits(h.text);
    if (code.length < 4) { question = 'ಸಂಖ್ಯೆ ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಹೇಳಿ.'; continue; }
    $('vread').textContent = code;
    const yes = await askYes(`${code.split('').map((c) => (/\d/.test(c) ? KN_DIGIT[Number(c)] : c)).join(' ')}. ಸರಿಯೇ?`);
    if (yes === 'yes') { await save(field, code); return code; }
    if (yes === 'skip') return null;
    question = 'ಸರಿ, ಮತ್ತೆ ಹೇಳಿ.';
  }
  return null;
}

async function askText(field, question) {
  for (let round = 0; round < 3; round += 1) {
    clearStage(); SKIPONLY();
    await say(question);
    const h = await hear('address');
    if (SKIP.test(h.text.trim()) || !h.text) { if (SKIP.test(h.text.trim())) return null; continue; }
    const v = h.text.trim();
    $('vread').textContent = v;
    const yes = await askYes(`${v}. ಸರಿಯೇ?`);
    if (yes === 'yes') { await save(field, v); return v; }
    if (yes === 'skip') return null;
    question = 'ಸರಿ, ಮತ್ತೆ ಹೇಳಿ.';
  }
  return null;
}

async function askGender(field) {
  clearStage();
  buttons([['ಮಹಿಳೆ', 'ಮಹಿಳೆ', 'primary'], ['ಪುರುಷ', 'ಪುರುಷ', ''], ['ಬೇಡ', 'ಬೇಡ', 'dark']]);
  await say('ನೀವು ಮಹಿಳೆಯೇ ಪುರುಷರೇ?');
  const h = await hear();
  if (SKIP.test(h.text.trim())) return null;
  const v = /ಮಹಿಳೆ|ಹೆಣ್ಣು|female|woman/i.test(h.text) ? 'Female' : /ಪುರುಷ|ಗಂಡು|male|man/i.test(h.text) ? 'Male' : null;
  if (v) await save(field, v);
  return v;
}

async function save(field, value) {
  try { await vault().put(field, value); } catch { /* refused values are never stored */ }
}

export const STEPS = [
  ['name', 'ಹೆಸರು', () => askName('name', 'ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಹೇಳಿ.')],
  ['father_name', 'ತಂದೆ / ಪತಿಯ ಹೆಸರು', () => askName('father_name', 'ನಿಮ್ಮ ತಂದೆಯ ಅಥವಾ ಪತಿಯ ಹೆಸರು ಹೇಳಿ.')],
  ['dob', 'ಜನ್ಮ ದಿನಾಂಕ', () => askDate('dob', 'ನಿಮ್ಮ ಜನ್ಮ ದಿನಾಂಕ ಹೇಳಿ. ಉದಾ: ಹದಿನೈದು ಆಗಸ್ಟ್ ಸಾವಿರದ ಒಂಬೈನೂರ ಐವತ್ತು.')],
  ['gender', 'ಲಿಂಗ', () => askGender('gender')],
  ['address', 'ವಿಳಾಸ', () => askText('address', 'ನಿಮ್ಮ ವಿಳಾಸ ಹೇಳಿ: ಮನೆ, ಊರು, ತಾಲ್ಲೂಕು, ಜಿಲ್ಲೆ.')],
  ['aadhaar', 'ಆಧಾರ್', () => askNumber('aadhaar', 'aadhaar', 'ಆಧಾರ್ ಸಂಖ್ಯೆಯನ್ನು ನಾಲ್ಕು ನಾಲ್ಕು ಅಂಕೆಯಾಗಿ, ನಿಧಾನವಾಗಿ ಹೇಳಿ. ಒಂದೇ ಅಂಕೆ ಎರಡು ಸಲ ಬಂದರೆ ಡಬಲ್ ಎನ್ನಬಹುದು. ಬೇಡವಾದರೆ ಬೇಡ ಎನ್ನಿ.')],
  ['ration_card', 'ಪಡಿತರ ಚೀಟಿ', () => askCode('ration_card', 'ಪಡಿತರ ಚೀಟಿ ಸಂಖ್ಯೆ ಹೇಳಿ.')],
  ['caste_certificate', 'ಜಾತಿ ಪ್ರಮಾಣ ಪತ್ರ', () => askCode('caste_certificate', 'ಜಾತಿ ಪ್ರಮಾಣ ಪತ್ರದ ಸಂಖ್ಯೆ ಹೇಳಿ.')],
  ['income_certificate', 'ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರ', () => askCode('income_certificate', 'ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರದ ಸಂಖ್ಯೆ ಹೇಳಿ.')],
  ['bank_account', 'ಬ್ಯಾಂಕ್ ಖಾತೆ', () => askNumber('bank_account', 'bank_account', 'ಬ್ಯಾಂಕ್ ಖಾತೆ ಸಂಖ್ಯೆ ಹೇಳಿ. ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಅಲ್ಲ.')],
  ['ifsc', 'IFSC', () => askIfsc('ifsc', 'ಬ್ಯಾಂಕಿನ IFSC ಕೋಡ್ ಅಕ್ಷರ ಅಕ್ಷರವಾಗಿ ಹೇಳಿ.')],
  ['mobile', 'ಮೊಬೈಲ್', () => askNumber('mobile', 'mobile', 'ನಿಮ್ಮ ಹತ್ತು ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಿಧಾನವಾಗಿ ಹೇಳಿ.')],
];

// ---------- PIN by voice ----------
async function askPin() {
  for (let round = 0; round < 3; round += 1) {
    clearStage(); buttons([]);
    await say('ನಾಲ್ಕು ಅಂಕಿಯ ರಹಸ್ಯ ಸಂಖ್ಯೆ, PIN, ಹೇಳಿ. ಇದು ನಿಮ್ಮ ವಿವರಗಳಿಗೆ ಬೀಗ.');
    const pin = spokenDigits((await hear()).text);
    if (pin.length < 4 || pin.length > 8) continue;
    $('vread').textContent = pin.replace(/./g, '•');
    const yes = await askYes(`${digitWords(pin)}. ಸರಿಯೇ?`);
    if (yes === 'yes') return pin;
  }
  return null;
}

async function start() {
  $('who').hidden = true;
  $('summary').hidden = true;
  $('vstage').hidden = false;
  const people = await vault().people();
  if (vault().isUnlocked()) return runSteps();
  if (people.length) {
    // Who is speaking? Then their PIN.
    const box = $('vcards');
    clearStage();
    people.slice(0, 3).forEach((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'vcard'; b.innerHTML = `<span class="no">${i + 1}</span><span class="kn"></span>`; b.querySelector('.kn').textContent = p.label; b.addEventListener('click', () => answer(String(i + 1))); box.appendChild(b); });
    buttons([['ಹೊಸ ವ್ಯಕ್ತಿ', 'ಹೊಸ', '']]);
    await say(`ಯಾರು ಮಾತನಾಡುತ್ತಿದ್ದೀರಿ? ${people.slice(0, 3).map((p, i) => `${KN_DIGIT[i + 1]}: ${p.label}`).join('. ')}. ಅಥವಾ ಹೊಸ ವ್ಯಕ್ತಿ ಎನ್ನಿ.`);
    const h = await hear();
    const n = pickNumber(h.text);
    if (n && people[n - 1]) {
      for (let t = 0; t < 3; t += 1) {
        const pin = await askPin();
        if (!pin) break;
        try { await vault().unlock(people[n - 1].id, pin); return showSummary(); } catch { await say('PIN ತಪ್ಪು.'); }
      }
      return stopVoice();
    }
  }
  // A new person: their name first (it becomes the profile's name), then a PIN.
  const tmpVault = vault();
  let chosen = null;
  const saveLater = [];
  const origPut = tmpVault.put;
  tmpVault.put = async (f, v) => { saveLater.push([f, v]); }; // keep in memory until the PIN exists
  chosen = await askName('name', 'ನಮಸ್ಕಾರ. ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಧ್ವನಿಯಲ್ಲೇ ತುಂಬೋಣ. ಮೊದಲು ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಹೇಳಿ.');
  tmpVault.put = origPut;
  const pin = await askPin();
  if (!pin) return stopVoice();
  await tmpVault.create(chosen || 'ನಾನು', pin);
  for (const [f, v] of saveLater) await save(f, v);
  return runSteps(1);
}

async function runSteps(from = 0) {
  for (let i = from; i < STEPS.length; i += 1) {
    const [, label, fn] = STEPS[i];
    $('vstep').textContent = `${i + 1} / ${STEPS.length} · ${label}`;
    await fn();
  }
  return showSummary();
}

function stopVoice() {
  $('vstage').hidden = true;
  $('who').hidden = vault().isUnlocked();
  try { audio?.pause(); speechSynthesis?.cancel(); window.__mahitiRec?.abort(); } catch { /* ignore */ }
}

async function showSummary() {
  $('vstage').hidden = true;
  $('who').hidden = true;
  $('open').hidden = true;
  $('summary').hidden = false;
  const all = await vault().all();
  const box = $('sumList');
  box.innerHTML = '';
  for (const [field, label, fn] of STEPS) {
    const v = all[field];
    const shown = v ? (SENSITIVE.has(field) ? mask(field, v) : field === 'dob' ? showDate(v) : field === 'name' && all.name_kn ? `${all.name_kn} · ${v}` : v) : '—';
    const row = document.createElement('div');
    row.className = 'srow';
    row.innerHTML = '<span><span class="k"></span><span class="v"></span></span>';
    row.querySelector('.k').textContent = label;
    row.querySelector('.v').textContent = shown;
    const speakB = document.createElement('button'); speakB.type = 'button'; speakB.className = 'btn'; speakB.append(icon('speaker')); speakB.setAttribute('aria-label', `${label} ಕೇಳಿ`);
    speakB.addEventListener('click', () => say(`${label}: ${v ? (SENSITIVE.has(field) ? `ಕೊನೆಯ 4 ಅಂಕೆ ${digitWords(String(v).replace(/\D/g, '').slice(-4))}` : shown) : 'ಇಲ್ಲ'}`));
    const editB = document.createElement('button'); editB.type = 'button'; editB.className = 'btn'; editB.textContent = 'ಬದಲಿಸಿ';
    editB.addEventListener('click', () => editField(fn));
    row.append(speakB, editB);
    box.appendChild(row);
  }
}

async function editField(fn) {
  $('summary').hidden = true;
  $('vstage').hidden = false;
  await fn();
  showSummary();
}

// "ವಿಳಾಸ ಬದಲಿಸಿ" / "change the address": re-ask just that field.
const FIELD_WORDS = { name: /^(?!.*(ತಂದೆ|ಪತಿ|father|husband)).*(ಹೆಸರು|name)/i, father_name: /ತಂದೆ|ಪತಿ|father|husband/i, dob: /ಜನ್ಮ|ದಿನಾಂಕ|birth|dob/i, gender: /ಲಿಂಗ|gender/i, address: /ವಿಳಾಸ|address/i, aadhaar: /ಆಧಾರ್|aadhaar|aadhar/i, ration_card: /ಪಡಿತರ|ರೇಷನ್|ration/i, caste_certificate: /ಜಾತಿ|caste/i, income_certificate: /ಆದಾಯ|income/i, bank_account: /ಖಾತೆ|account/i, ifsc: /ifsc|ಐಎಫ್‌ಎಸ್‌ಸಿ/i, mobile: /ಮೊಬೈಲ್|mobile|phone/i };
export function fieldFromSpeech(text) {
  for (const [f, re] of Object.entries(FIELD_WORDS)) if (re.test(text)) return f;
  return null;
}
async function listenForChange() {
  $('summary').hidden = true;
  $('vstage').hidden = false;
  clearStage(); buttons([]);
  await say('ಯಾವುದನ್ನು ಬದಲಿಸಬೇಕು? ಉದಾ: ವಿಳಾಸ ಬದಲಿಸಿ.');
  const f = fieldFromSpeech((await hear()).text);
  const step = STEPS.find(([k]) => k === f);
  if (step) await step[2]();
  showSummary();
}

$('voiceStart').addEventListener('click', start);
$('typeToggle').addEventListener('click', () => { $('newPerson').hidden = !$('newPerson').hidden; });
$('vtype').addEventListener('submit', (e) => { e.preventDefault(); const v = $('vtypeIn').value.trim(); if (v) { $('vtypeIn').value = ''; answer(v); } });
$('sumListen').addEventListener('click', listenForChange);
$('sumDone').addEventListener('click', async () => {
  $('summary').hidden = true; $('open').hidden = false; window.mahitiProfile.renderList?.();
  // Signed up: the non-sensitive fields go to the forms helper, then back to Mahiti.
  try {
    const a = await window.mahitiProfile.vault.all();
    const values = { name: a.name, district: a.district, taluk: a.taluk, gender: /female|ಮಹಿಳೆ/i.test(a.gender ?? '') ? 'female' : a.gender ? 'male' : undefined, income: a.annual_income ? Number(a.annual_income) : undefined };
    localStorage.setItem('mahiti.profile.v1', JSON.stringify({ consent: true, values }));
  } catch { /* the vault is locked */ }
  say('ಎಲ್ಲಾ ಉಳಿಸಿದೆ. ಈ ಸಾಧನದಲ್ಲಿ ಮಾತ್ರ. ಈಗ ಮಾಹಿತಿಗೆ ಹೋಗೋಣ.');
  setTimeout(() => { location.href = `/${location.search.includes('browservoice') ? '?browservoice' : ''}`; }, 2500);
});

window.mahitiVoiceProfile = { start, answer, showSummary, fieldFromSpeech };
