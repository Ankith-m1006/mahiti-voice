// Mahiti form kit: everything the extension needs to read a government
// form and fill it by voice. Pure functions first (tested in node), then
// small DOM helpers. No network, no keys.

// ---------- transliteration: Kannada / Devanagari -> English letters ------
// Names are transliterated, never translated: ಸಿದ್ದಮ್ಮ -> Siddamma.

const KN = 0x0c80;
const DEVA_OFFSET = 0x0c80 - 0x0900; // the two blocks share one layout

const VOWELS = {
  0x05: 'a', 0x06: 'a', 0x07: 'i', 0x08: 'i', 0x09: 'u', 0x0a: 'u', 0x0b: 'ru',
  0x0e: 'e', 0x0f: 'e', 0x10: 'ai', 0x12: 'o', 0x13: 'o', 0x14: 'au',
  // Devanagari-only short e/o land on these after the shift
  0x0d: 'e', 0x11: 'o',
};
const SIGNS = {
  0x3e: 'a', 0x3f: 'i', 0x40: 'i', 0x41: 'u', 0x42: 'u', 0x43: 'ru',
  0x46: 'e', 0x47: 'e', 0x48: 'ai', 0x4a: 'o', 0x4b: 'o', 0x4c: 'au',
  0x45: 'e', 0x49: 'o',
};
const CONS = {
  0x15: 'k', 0x16: 'kh', 0x17: 'g', 0x18: 'gh', 0x19: 'n',
  0x1a: 'ch', 0x1b: 'chh', 0x1c: 'j', 0x1d: 'jh', 0x1e: 'ny',
  0x1f: 't', 0x20: 'th', 0x21: 'd', 0x22: 'dh', 0x23: 'n',
  0x24: 't', 0x25: 'th', 0x26: 'd', 0x27: 'dh', 0x28: 'n',
  0x2a: 'p', 0x2b: 'ph', 0x2c: 'b', 0x2d: 'bh', 0x2e: 'm',
  0x2f: 'y', 0x30: 'r', 0x31: 'r', 0x32: 'l', 0x33: 'l', 0x35: 'v',
  0x36: 'sh', 0x37: 'sh', 0x38: 's', 0x39: 'h', 0x34: 'l',
};
const VIRAMA = 0x4d;
const ANUSVARA = 0x02;
const VISARGA = 0x03;
const NUKTA = 0x3c;

function indicOffset(ch) {
  const c = ch.codePointAt(0);
  if (c >= 0x0c80 && c <= 0x0cff) return { o: c - KN, deva: false };
  if (c >= 0x0900 && c <= 0x097f) return { o: c + DEVA_OFFSET - KN, deva: true };
  return null;
}

function translitWord(word) {
  const chars = [...word];
  let out = '';
  let deva = false;
  for (let i = 0; i < chars.length; i += 1) {
    const x = indicOffset(chars[i]);
    if (!x) { out += chars[i]; continue; }
    deva = deva || x.deva;
    const { o } = x;
    if (o === NUKTA) continue;
    if (VOWELS[o]) { out += VOWELS[o]; continue; }
    if (o === ANUSVARA) {
      const nx = chars[i + 1] ? indicOffset(chars[i + 1]) : null;
      out += nx && [0x2a, 0x2b, 0x2c, 0x2d, 0x2e].includes(nx.o) ? 'm' : 'n';
      continue;
    }
    if (o === VISARGA) { out += 'h'; continue; }
    if (o >= 0x66 && o <= 0x6f) { out += String(o - 0x66); continue; }
    if (CONS[o]) {
      out += CONS[o];
      let j = i + 1;
      while (chars[j] && indicOffset(chars[j])?.o === NUKTA) j += 1;
      const nx = chars[j] ? indicOffset(chars[j]) : null;
      if (nx && nx.o === VIRAMA) { i = j; continue; }
      if (nx && SIGNS[nx.o]) { out += SIGNS[nx.o]; i = j; continue; }
      // Hindi drops the final inherent vowel (राम -> Ram); Kannada keeps it (ರಾಮ -> Rama).
      const last = !nx;
      if (!(deva && last)) out += 'a';
      i = j - 1;
      continue;
    }
    if (SIGNS[o]) { out += SIGNS[o]; continue; }
  }
  return out;
}

export function hasIndic(text) {
  return /[ऀ-ॿಀ-೿]/.test(String(text ?? ''));
}

export function transliterate(text) {
  return String(text ?? '')
    .split(/(\s+)/)
    .map((w) => (hasIndic(w) ? translitWord(w) : w))
    .join('')
    .replace(/\S+/g, (w) => (hasIndic(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)));
}

// ---------- words the panel listens for -----------------------------------

const DIGITS = { '೦': 0, '೧': 1, '೨': 2, '೩': 3, '೪': 4, '೫': 5, '೬': 6, '೭': 7, '೮': 8, '೯': 9, '०': 0, '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9 };
export function asciiDigits(text) {
  return String(text ?? '').replace(/[೦-೯०-९]/g, (d) => String(DIGITS[d]));
}

function norm(text) {
  return asciiDigits(text).toLowerCase().replace(/[.,!?;:"'“”‘’()\[\]{}।|]/g, ' ').replace(/\s+/g, ' ').trim();
}

export const PANEL_COMMANDS = {
  next: ['ok', 'okay', 'yes', 'next', 'correct', 'sari', 'ಸರಿ', 'ಹೌದು', 'ಮುಂದೆ', 'ಓಕೆ', 'ಆಯ್ತು', 'ठीक', 'हाँ', 'हां', 'आगे', 'सही'],
  redo: ['change', 'again', 'no', 'wrong', 'ಬದಲಿಸಿ', 'ಬದಲಾಯಿಸಿ', 'ಇಲ್ಲ', 'ತಪ್ಪು', 'ಮತ್ತೆ', 'बदलो', 'नहीं', 'गलत', 'फिर से'],
  skip: ['skip', 'leave', 'ಬಿಡಿ', 'ಬಿಡು', 'ಬೇಡ', 'ಮುಂದಿನದು', 'छोड़ो', 'छोड़ें', 'रहने दो'],
  back: ['back', 'previous', 'ಹಿಂದೆ', 'ಹಿಂದಿನದು', 'पीछे', 'वापस'],
  stop: ['stop', 'ನಿಲ್ಲಿಸಿ', 'ನಿಲ್ಲಿಸು', 'ಸಾಕು', 'रुको', 'बंद करो', 'बस'],
};

// A short reply that is one of the commands, or null.
export function panelCommand(text) {
  const m = norm(text);
  if (!m || m.split(' ').length > 3) return null;
  for (const [name, words] of Object.entries(PANEL_COMMANDS)) {
    if (words.some((w) => (/^[a-z ]+$/.test(w) ? new RegExp(`(^|\\s)${w}(\\s|$)`).test(m) : m.includes(w)))) return name;
  }
  return null;
}

// ---------- understanding a field from its label --------------------------

export function fieldKind({ type = '', tag = '', label = '', name = '', id = '', placeholder = '', autocomplete = '' }) {
  const hay = `${label} ${name} ${id} ${placeholder} ${autocomplete}`.toLowerCase();
  const t = String(type).toLowerCase();
  if (/captcha|ಕ್ಯಾಪ್ಚಾ|कैप्चा|security code|verification code|enter the (text|code)/i.test(hay)) return 'captcha';
  if (/\botp\b|one.?time|ಒಟಿಪಿ|ओटीपी/i.test(hay)) return 'otp';
  if (t === 'password') return 'password';
  if (t === 'file') return 'file';
  if (['hidden', 'submit', 'button', 'image', 'reset'].includes(t)) return 'ignore';
  if (/aadhaar|aadhar|\buid\b|ಆಧಾರ್|आधार/i.test(hay)) return 'aadhaar';
  if (tag === 'select') return 'select';
  if (t === 'radio') return 'radio';
  if (t === 'checkbox') return 'checkbox';
  if (t === 'date' || /date of birth|\bdob\b|ಜನ್ಮ ದಿನಾಂಕ|जन्म तिथि|\bdate\b|ದಿನಾಂಕ|तारीख/i.test(hay)) return 'date';
  if (t === 'tel' || /mobile|phone|ಮೊಬೈಲ್|ದೂರವಾಣಿ|मोबाइल|फ़ोन|फोन/i.test(hay)) return 'phone';
  if (t === 'email' || /e-?mail|ಇಮೇಲ್|ईमेल/i.test(hay)) return 'email';
  if (t === 'number' || /income|amount|age|pin ?code|pincode|ಆದಾಯ|ವಯಸ್ಸು|ಪಿನ್|आय|उम्र|पिन/i.test(hay)) return 'number';
  return 'text';
}

// Does the form want English letters here? Most Indian government forms
// want names and addresses in English even when the labels are bilingual.
export function wantsEnglish({ label = '', pattern = '', lang = '' }) {
  if (/english|ಇಂಗ್ಲಿಷ್|ಆಂಗ್ಲ|अंग्रेज़ी|अंग्रेजी|in capital/i.test(label)) return true;
  if (/a-z/i.test(pattern) && !/\\u0c|\\u09/.test(pattern)) return true;
  if (lang && /^en/i.test(lang)) return true;
  return false;
}

// The part of a bilingual label in the user's language, for speaking.
// "ಜಿಲ್ಲೆ / District *" -> kn: "ಜಿಲ್ಲೆ", en: "District".
export function labelFor(label, lang = 'kn') {
  const clean = String(label ?? '').replace(/\([^)]*\)/g, ' ').replace(/\b(in english|in capitals?)\b/gi, ' ').replace(/[*:]+/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = clean.split(/\s*[/|]\s*/).filter(Boolean);
  const kn = parts.find((p) => /[ಀ-೿]/.test(p));
  const hi = parts.find((p) => /[ऀ-ॿ]/.test(p));
  const en = parts.find((p) => /^[\x00-\x7f]+$/.test(p));
  if (lang === 'kn') return kn ?? en ?? clean;
  if (lang === 'hi') return hi ?? en ?? clean;
  return en ?? clean;
}

// ---------- turning an answer into a field value --------------------------

function lev(a, b) {
  const m = a.length; const n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    const cur = [i];
    for (let j = 1; j <= n; j += 1) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

function similarity(a, b) {
  const x = norm(a).replace(/\s/g, ''); const y = norm(b).replace(/\s/g, '');
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.includes(y) || y.includes(x)) return 0.9;
  return 1 - lev(x, y) / Math.max(x.length, y.length);
}

const SAME = [
  // Female before male: in Kannada letters ಫೀಮೇಲ್ contains ಮೇಲ್.
  ['female', 'ಹೆಣ್ಣು', 'ಮಹಿಳೆ', 'ಸ್ತ್ರೀ', 'ಫೀಮೇಲ್', 'ಫಿಮೇಲ್', 'महिला', 'स्त्री', 'फीमेल', 'woman'],
  ['male', 'ಗಂಡು', 'ಪುರುಷ', 'ಮೇಲ್', 'पुरुष', 'मेल', 'man'],
  ['other', 'ಇತರ', 'ತೃತೀಯ', 'ಅದರ್', 'ಓದರ್', 'अन्य'], ['yes', 'ಹೌದು', 'हाँ', 'हां'], ['no', 'ಇಲ್ಲ', 'नहीं'],
];

// Best option for a spoken answer: matches either script, by sound too.
// options: [{ value, text }]. Returns the option or null if nothing is close.
// English words must match whole ("female" contains "male"); Kannada and
// Hindi words may carry suffixes, so they match inside a word.
function hasWord(text, w) {
  const t = norm(text);
  if (/^[a-z ]+$/.test(w)) return new RegExp(`(^|\\s)${w}(\\s|$)`).test(t);
  return t.includes(w);
}

export function matchOption(answer, options) {
  const said = [answer, transliterate(answer)];
  for (const group of SAME) {
    if (said.some((s) => group.some((g) => hasWord(s, g)))) {
      const hit = options.find((o) => group.some((g) => hasWord(o.text, g)));
      if (hit) return hit;
    }
  }
  let best = null; let score = 0;
  for (const o of options) {
    if (!o.text || /^(-+|select|choose|ಆಯ್ಕೆ)/i.test(o.text.trim())) continue;
    for (const part of String(o.text).split(/\s*[/|]\s*/)) {
      for (const s of said) {
        const sc = similarity(s, part);
        if (sc > score) { score = sc; best = o; }
      }
    }
  }
  return score >= 0.6 ? best : null;
}

const MONTHS = [
  ['jan', 'ಜನವರಿ', 'जनवरी'], ['feb', 'ಫೆಬ್ರವರಿ', 'ಫೆಬ್ರುವರಿ', 'फ़रवरी', 'फरवरी'], ['mar', 'ಮಾರ್ಚ್', 'मार्च'], ['apr', 'ಏಪ್ರಿಲ್', 'अप्रैल'],
  ['may', 'ಮೇ', 'मई'], ['jun', 'ಜೂನ್', 'जून'], ['jul', 'ಜುಲೈ', 'जुलाई'], ['aug', 'ಆಗಸ್ಟ್', 'अगस्त'],
  ['sep', 'ಸೆಪ್ಟೆಂಬರ್', 'सितंबर', 'सितम्बर'], ['oct', 'ಅಕ್ಟೋಬರ್', 'अक्टूबर'], ['nov', 'ನವೆಂಬರ್', 'नवंबर', 'नवम्बर'], ['dec', 'ಡಿಸೆಂಬರ್', 'दिसंबर', 'दिसम्बर'],
];

// "12 ಮಾರ್ಚ್ 1980", "12/3/1980", "March 12 1980" -> "1980-03-12"; null if unsure.
export function parseDate(text) {
  const m = norm(text);
  let d = null; let mo = null; let y = null;
  const nums = (m.match(/\d+/g) ?? []).map(Number);
  MONTHS.forEach((names, i) => { if (names.some((n) => m.includes(n))) mo = i + 1; });
  if (mo) {
    y = nums.find((n) => n > 1900 && n < 2100) ?? null;
    d = nums.find((n) => n >= 1 && n <= 31) ?? null;
  } else if (nums.length >= 3) {
    [d, mo, y] = nums;
    if (d > 1900) [y, mo, d] = nums;
  }
  if (!d || !mo || !y || mo > 12 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// The value to put in a field for what was said.
export function valueFor(kind, answer, { english = false } = {}) {
  const a = String(answer ?? '').trim();
  if (!a) return null;
  switch (kind) {
    case 'aadhaar': { const n = asciiDigits(a).replace(/\D/g, ''); return n.length === 12 ? n.replace(/(\d{4})(?=\d)/g, '$1 ') : null; }
    case 'phone': { const n = asciiDigits(a).replace(/\D/g, ''); return n.length >= 10 ? n.slice(-10) : null; }
    case 'number': { const n = asciiDigits(a).replace(/[^\d.]/g, ''); return n || null; }
    case 'email': return a.replace(/\s+at\s+/i, '@').replace(/\s+dot\s+/gi, '.').replace(/\s/g, '').toLowerCase();
    case 'date': return parseDate(a);
    default: return english && hasIndic(a) ? transliterate(a) : asciiDigits(a);
  }
}

// How to read a value back: Aadhaar in groups of 4, digits one by one.
export function readBack(kind, value) {
  if (kind === 'aadhaar' || kind === 'phone') {
    return (String(value).replace(/\s/g, '').match(/\d{1,4}/g) ?? []).map((g) => g.split('').join(' ')).join(', ');
  }
  return String(value);
}

// ---------- DOM helpers (browser only) ------------------------------------

function textOf(node) {
  return (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

// Label for a control: <label for>, wrapping label, aria, placeholder,
// the table cell to its left, or the nearest text just before it.
export function findLabel(elx, doc = elx.ownerDocument) {
  if (elx.id) {
    const l = doc.querySelector(`label[for="${CSS.escape(elx.id)}"]`);
    if (l && textOf(l)) return textOf(l);
  }
  const wrap = elx.closest('label');
  if (wrap && textOf(wrap)) return textOf(wrap);
  if (elx.getAttribute('aria-label')) return elx.getAttribute('aria-label').trim();
  const by = elx.getAttribute('aria-labelledby');
  if (by) {
    const t = by.split(/\s+/).map((i) => textOf(doc.getElementById(i))).filter(Boolean).join(' ');
    if (t) return t;
  }
  const cell = elx.closest('td,th');
  if (cell?.previousElementSibling && textOf(cell.previousElementSibling)) return textOf(cell.previousElementSibling);
  let node = elx;
  for (let up = 0; up < 3 && node; up += 1) {
    const prev = node.previousElementSibling;
    if (prev && !prev.matches('input,select,textarea,button') && textOf(prev) && textOf(prev).length < 140) return textOf(prev);
    node = node.parentElement;
  }
  return elx.getAttribute('placeholder') || elx.getAttribute('title') || elx.name || '';
}

function visible(elx) {
  if (elx.disabled || elx.readOnly) return false;
  const st = elx.ownerDocument.defaultView.getComputedStyle(elx);
  if (st.display === 'none' || st.visibility === 'hidden') return false;
  const r = elx.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

// Every fillable field in page order, radios grouped by name.
export function readForm(root = document) {
  const out = [];
  const seenRadio = new Set();
  for (const elx of root.querySelectorAll('input, select, textarea')) {
    if (elx.closest('[data-mahiti-ui]')) continue;
    const type = (elx.getAttribute('type') || (elx.tagName === 'SELECT' ? 'select' : elx.tagName === 'TEXTAREA' ? 'textarea' : 'text')).toLowerCase();
    if (type === 'radio') {
      if (!elx.name || seenRadio.has(elx.name)) continue;
      seenRadio.add(elx.name);
      const group = [...root.querySelectorAll(`input[type="radio"][name="${CSS.escape(elx.name)}"]`)].filter(visible);
      if (!group.length) continue;
      const row = elx.closest('tr, .row, div');
      const label = (() => {
        const cell = elx.closest('td');
        if (cell?.previousElementSibling) return textOf(cell.previousElementSibling);
        const fs = elx.closest('fieldset');
        if (fs?.querySelector('legend')) return textOf(fs.querySelector('legend'));
        return findLabel(row ?? elx);
      })();
      out.push({ el: group[0], group, kind: 'radio', label, options: group.map((r) => ({ value: r.value, text: findLabel(r) || r.value, el: r })) });
      continue;
    }
    if (!visible(elx)) continue;
    const label = findLabel(elx);
    const meta = { type, tag: elx.tagName.toLowerCase(), label, name: elx.name, id: elx.id, placeholder: elx.placeholder ?? '', autocomplete: elx.autocomplete ?? '' };
    const kind = fieldKind(meta);
    if (kind === 'ignore') continue;
    const f = { el: elx, kind, label, english: wantsEnglish({ label, pattern: elx.getAttribute('pattern') ?? '', lang: elx.getAttribute('lang') ?? '' }) };
    if (kind === 'select') f.options = [...elx.options].map((o) => ({ value: o.value, text: textOf(o) }));
    out.push(f);
  }
  return out;
}

// Set a value the way a person would, so React/Angular/JSF forms notice.
export function setValue(elx, value) {
  const proto = elx.tagName === 'SELECT' ? HTMLSelectElement.prototype : elx.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  elx.focus({ preventScroll: true });
  if (setter) setter.call(elx, value); else elx.value = value;
  for (const type of ['input', 'change']) elx.dispatchEvent(new Event(type, { bubbles: true }));
  elx.dispatchEvent(new Event('blur', { bubbles: true }));
}

export function check(elx) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set;
  if (setter) setter.call(elx, true); else elx.checked = true;
  elx.dispatchEvent(new Event('click', { bubbles: true }));
  elx.dispatchEvent(new Event('change', { bubbles: true }));
}

// The submit control, to point at (never to press).
export function findSubmit(root = document) {
  return root.querySelector('button[type="submit"], input[type="submit"]')
    || [...root.querySelectorAll('button, a, input[type="button"]')].find((b) => /submit|ಸಲ್ಲಿಸಿ|जमा/i.test(b.textContent || b.value || ''));
}

// ---------- page-aware guide: amounts, eligibility, grounding -------------

const LAKH = ['lakh', 'lakhs', 'lac', 'ಲಕ್ಷ', 'लाख'];
const THOUSAND = ['thousand', 'ಸಾವಿರ', 'हज़ार', 'हजार'];
const KN_HALF = /ವರೆ|and a half|ಮುಕ್ಕಾಲು|साढ़े|ढाई/;

// "₹2,50,000", "2.5 lakh", "ಎರಡು ಲಕ್ಷ", "50 ಸಾವಿರ", "ಎರಡೂವರೆ ಲಕ್ಷ" -> rupees.
export function parseAmount(text) {
  const raw = asciiDigits(text).toLowerCase().replace(/[₹,]/g, '').replace(/rs\.?|rupees|ರೂ\.?|ರೂಪಾಯಿ|रुपये|रु\.?/g, ' ');
  const words = { 'ಒಂದು': 1, 'ಎರಡು': 2, 'ಎರಡೂ': 2, 'ಮೂರು': 3, 'ನಾಲ್ಕು': 4, 'ಐದು': 5, 'ಆರು': 6, 'ಏಳು': 7, 'ಎಂಟು': 8, 'ಒಂಬತ್ತು': 9, 'ಹತ್ತು': 10, 'ಇಪ್ಪತ್ತು': 20, 'ಮೂವತ್ತು': 30, 'ನಲವತ್ತು': 40, 'ಐವತ್ತು': 50, 'ಅರವತ್ತು': 60, 'ಎಪ್ಪತ್ತು': 70, 'ಎಂಬತ್ತು': 80, 'ತೊಂಬತ್ತು': 90, 'ನೂರು': 100,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'एक': 1 };
  let n = null;
  const num = raw.match(/\d+(\.\d+)?/);
  if (num) n = Number(num[0]);
  else for (const [w, v] of Object.entries(words)) if (raw.includes(w)) { n = v; break; }
  if (n === null) return null;
  if (KN_HALF.test(raw) && n < 100) n += 0.5;
  if (LAKH.some((w) => raw.includes(w))) n *= 100000;
  else if (THOUSAND.some((w) => raw.includes(w))) n *= 1000;
  return Math.round(n);
}

export const CATEGORIES = {
  sc: ['sc', 'scheduled caste', 'ಪರಿಶಿಷ್ಟ ಜಾತಿ', 'ಎಸ್‌ಸಿ', 'ಎಸ್ ಸಿ', 'अनुसूचित जाति'],
  st: ['st', 'scheduled tribe', 'ಪರಿಶಿಷ್ಟ ಪಂಗಡ', 'ಎಸ್‌ಟಿ', 'ಎಸ್ ಟಿ', 'अनुसूचित जनजाति'],
  obc: ['obc', 'backward', 'ಹಿಂದುಳಿದ', 'ಒಬಿಸಿ', 'पिछड़ा', 'ओबीसी'],
  general: ['general', 'gm', 'ಸಾಮಾನ್ಯ', 'सामान्य'],
};
export const LEVELS = {
  class9: ['class 9', 'class ix', '9th', 'ಒಂಬತ್ತನೇ', '9ನೇ', 'कक्षा 9'],
  class10: ['class 10', 'class x', '10th', 'sslc', 'ಹತ್ತನೇ', '10ನೇ', 'कक्षा 10'],
  puc: ['puc', 'pre-university', 'class 11', 'class 12', '12th', 'ಪಿಯುಸಿ', 'ಪಿ ಯು ಸಿ', 'इंटर'],
  degree: ['degree', 'graduation', 'graduate', 'graduates', 'b.a', 'b.com', 'b.sc', 'ಪದವಿ', 'ಪದವೀಧರ', 'ಡಿಗ್ರಿ', 'स्नातक', 'डिग्री'],
  diploma: ['diploma', 'polytechnic', 'ಡಿಪ್ಲೊಮಾ', 'डिप्लोमा'],
};
const GIRL = /\b(girl|girls|women|woman|female)\b|ಹೆಣ್ಣು|ವಿದ್ಯಾರ್ಥಿನಿ|ಮಹಿಳೆ|लड़की|छात्रा|महिला/i;
const BOY = /\b(boy|male|man)\b|ಹುಡುಗ|ಗಂಡು|लड़का/i;

function findKeys(text, table) {
  const t = ` ${norm(text)} `;
  return Object.entries(table).filter(([, ws]) => ws.some((w) => (/^[a-z0-9 .-]+$/.test(w) ? new RegExp(`(^|[^a-z0-9])${w.replace(/[.]/g, '\\.')}([^a-z0-9]|$)`).test(t) : t.includes(w)))).map(([k]) => k);
}

// Rules from a scheme's "who can apply" line. Anything not understood is
// kept as a plain condition for the person to check.
export function parseRules(who) {
  const t = String(who ?? '');
  const lower = t.toLowerCase();
  const rules = { categories: [], levels: [], gender: null, maxIncome: null, noTax: false, unchecked: [] };
  if (/income tax|gst return|tax payer|taxpayer|ಆದಾಯ ತೆರಿಗೆ|आयकर/i.test(t)) rules.noTax = true;
  for (const m of t.matchAll(/(?:not found a job|unemployed|household (?:electricity )?connection|meter)[^.;]*/gi)) rules.unchecked.push(m[0].trim());
  if (!/any category|all categories/.test(lower)) rules.categories = findKeys(t, CATEGORIES).filter((k) => k !== 'general');
  rules.levels = findKeys(t, LEVELS);
  if (GIRL.test(t)) rules.gender = 'female';
  const inc = t.match(/income[^.;]*?(?:below|under|less than|up to|upto|not more than|not exceeding)\s*([₹\d,. ]+(?:lakh|lakhs|lac)?)/i);
  if (inc) rules.maxIncome = parseAmount(inc[1]);
  const marks = t.match(/(at least|minimum of|scored)\s*\d+\s*%[^.;]*/i);
  if (marks) rules.unchecked.push(marks[0].trim());
  return rules;
}

// answers: { category, level, gender, income }. Returns
// { status: 'maybe' | 'no', reasons: [...], unchecked: [...] }. Never "yes":
// the office decides.
export function checkEligibility(rules, answers) {
  const reasons = [];
  if (rules.categories.length && answers.category && !rules.categories.includes(answers.category)) reasons.push('category');
  if (rules.levels.length && answers.level && !rules.levels.includes(answers.level)) reasons.push('level');
  if (rules.gender === 'female' && answers.gender === 'male') reasons.push('gender');
  if (rules.maxIncome && Number.isFinite(answers.income) && answers.income > rules.maxIncome) reasons.push('income');
  if (rules.noTax && answers.taxpayer === true) reasons.push('tax');
  return { status: reasons.length ? 'no' : 'maybe', reasons, unchecked: rules.unchecked };
}

// Grounding: a claim is kept only if its words are on the page block it
// cites. Small differences (case, punctuation, ₹ signs) are allowed.
function squash(s) { return norm(s).replace(/[^\p{L}\p{N}%]+/gu, ' ').trim(); }
export function onPage(claim, sourceText) {
  const c = squash(claim);
  const src = squash(sourceText);
  if (!c || !src) return false;
  if (src.includes(c)) return true;
  const words = c.split(' ').filter((w) => w.length > 2);
  if (!words.length) return false;
  const hit = words.filter((w) => src.includes(w)).length;
  return hit / words.length >= 0.8;
}

// Keep only grounded fields of a model's reading of the page.
// read = { portal: {name, source[]}, schemes: [{name, who, deadline, amount, documents[], source[]}] }
// blocks = [{ id, text }]
export function groundRead(read, blocks) {
  const byId = new Map(blocks.map((b) => [b.id, b.text]));
  const textOf = (ids) => (Array.isArray(ids) ? ids : []).map((i) => byId.get(i)).filter(Boolean).join(' \n ');
  const keep = (v, ids) => (v && onPage(v, textOf(ids)) ? String(v).trim() : null);
  const schemes = (Array.isArray(read?.schemes) ? read.schemes : []).slice(0, 6).map((s) => {
    const src = (Array.isArray(s.source) ? s.source : []).filter((i) => byId.has(i));
    const name = keep(s.name, src);
    if (!name) return null;
    return {
      name,
      name_kn: typeof s.name_kn === 'string' ? s.name_kn.slice(0, 120) : null,
      who: keep(s.who, src),
      deadline: keep(s.deadline, src),
      amount: keep(s.amount, src),
      documents: (Array.isArray(s.documents) ? s.documents : []).map((d) => keep(d, src)).filter(Boolean).slice(0, 10),
      source: src,
    };
  }).filter(Boolean);
  const psrc = (Array.isArray(read?.portal?.source) ? read.portal.source : []).filter((i) => byId.has(i));
  const portal = { name: keep(read?.portal?.name, psrc), name_kn: typeof read?.portal?.name_kn === 'string' ? read.portal.name_kn.slice(0, 120) : null, source: psrc };
  return { portal, schemes };
}

// No model needed: read schemes from headings followed by "Who can apply",
// "Last date", "Amount" and a document list. Works on well-structured pages.
export function readSchemesPlain(blocks) {
  const schemes = [];
  let cur = null;
  let inDocs = false;
  for (const b of blocks) {
    const t = b.text.trim();
    if (b.tag === 'h2' || b.tag === 'h3') {
      cur = { name: t, who: null, deadline: null, amount: null, documents: [], source: [b.id] };
      schemes.push(cur);
      inDocs = false;
      continue;
    }
    if (!cur) continue;
    const kv = t.match(/^(who can apply|eligibility|last date(?: to apply)?|deadline|amount|what you get|benefit|documents(?: needed| required)?)\s*[:\-]\s*(.*)$/i);
    if (kv) {
      const k = kv[1].toLowerCase();
      cur.source.push(b.id);
      if (k.startsWith('who') || k.startsWith('elig')) cur.who = kv[2];
      else if (k.startsWith('last') || k.startsWith('dead')) cur.deadline = kv[2];
      else if (k.startsWith('amount') || k.startsWith('what') || k.startsWith('benefit')) cur.amount = kv[2];
      else { inDocs = true; if (kv[2]) cur.documents.push(...kv[2].split(/,\s*/).filter(Boolean)); }
      continue;
    }
    if (inDocs && b.tag === 'li') { cur.documents.push(t); cur.source.push(b.id); }
  }
  const title = blocks.find((b) => b.tag === 'h1') ?? blocks[0];
  // A heading is a scheme only if the page says who can apply for it.
  return { portal: { name: title?.text ?? '', source: title ? [title.id] : [] }, schemes: schemes.filter((x) => x.who) };
}

// Spoken answers for the eligibility questions.
export function matchCategory(text) {
  const keys = findKeys(text, CATEGORIES);
  const t = norm(text);
  if (/ಸಾಮಾನ್ಯ|general|सामान्य/.test(t)) return 'general';
  return keys.find((k) => k !== 'general') ?? null;
}
export function matchLevel(text) {
  const t = norm(asciiDigits(text));
  if (/\b9\b|ಒಂಬತ್ತ/.test(t)) return 'class9';
  if (/\b10\b|ಹತ್ತನೇ|ಹತ್ತು|sslc|ಎಸ್ಎಸ್ಎಲ್ಸಿ/.test(t)) return 'class10';
  return findKeys(text, LEVELS)[0] ?? null;
}

// ---------- Mahiti Watch: is a service late, and what is owed ----------

function isoDate(d) { return d.toISOString().slice(0, 10); }
function utc(iso) { const [y, m, dd] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd)); }

// Karnataka government offices close on Sundays and on the 2nd and 4th
// Saturdays. Public holidays are not known here (the app says so).
export function isWorkingDay(iso) {
  const d = utc(iso);
  const wd = d.getUTCDay();
  if (wd === 0) return false;
  if (wd === 6) { const nth = Math.ceil(d.getUTCDate() / 7); if (nth === 2 || nth === 4) return false; }
  return true;
}

export function addWorkingDays(iso, n) {
  let d = utc(iso);
  let left = n;
  while (left > 0) { d = new Date(d.getTime() + 86400000); if (isWorkingDay(isoDate(d))) left -= 1; }
  return isoDate(d);
}

// Working days after `due`, up to and including `today`.
export function workingDaysLate(due, today) {
  if (today <= due) return 0;
  let n = 0;
  let d = utc(due);
  while (isoDate(d) < today) { d = new Date(d.getTime() + 86400000); if (isWorkingDay(isoDate(d))) n += 1; }
  return n;
}

// Graded compensation: each late day is paid at its band's rate; the total
// never exceeds the last band's cap.
export function sakalaCompensation(daysLate, scale) {
  if (!daysLate || !Array.isArray(scale) || !scale.length) return 0;
  let total = 0;
  for (let day = 1; day <= daysLate; day += 1) {
    const band = scale.find((b) => day >= b.from && day <= b.to) ?? scale[scale.length - 1];
    if (day > scale[scale.length - 1].to) break;
    total += band.per_day;
  }
  return Math.min(total, scale[scale.length - 1].max_total);
}

// Which Sakala service a status page is about (the rules file's fact id).
export function sakalaService(text) {
  const t = norm(text);
  if (/income certificate|ಆದಾಯ ಪ್ರಮಾಣ/.test(t)) return 'sakala_income_certificate_days';
  if (/caste certificate|ಜಾತಿ ಪ್ರಮಾಣ/.test(t)) return 'sakala_caste_certificate_days';
  if (/ration card.*(modif|change|correction)|ಪಡಿತರ.*(ತಿದ್ದುಪಡಿ|ಬದಲಾವಣೆ)/.test(t)) return 'sakala_ration_modification_days';
  if (/pension|ಪಿಂಚಣಿ/.test(t)) return 'sakala_pension_days';
  return null;
}

// Read "Label: value" lines and two-cell table rows from a status page.
// Returns { service, status, appliedOn (ISO), gsc, timeLimit, labels }.
export function readStatus(lines) {
  const out = { service: null, status: null, appliedOn: null, gsc: null, timeLimit: null, labels: {} };
  for (const raw of lines) {
    const line = String(raw).replace(/[ \u00a0]+/g, ' ').trim();
    const m = line.match(/^([^:|\t]{2,60}?) ?(?::|\t|\|)\s*(.+)$/);
    if (!m) continue;
    const [, label, value] = m;
    const l = label.toLowerCase();
    if (/gsc|application (no|number|id)|acknowledg|ಅರ್ಜಿ ಸಂಖ್ಯೆ/.test(l)) { const g = asciiDigits(value).replace(/\s/g, '').match(/[A-Z0-9]{6,20}/i); if (g) { out.gsc = g[0]; out.labels.gsc = line; } }
    else if (/^(application )?status|ಸ್ಥಿತಿ/.test(l)) { out.status = /reject|ತಿರಸ್ಕ/i.test(value) ? 'rejected' : /pending|under process|in progress|ಬಾಕಿ/i.test(value) ? 'pending' : /approved|issued|delivered|ಮಂಜೂರು/i.test(value) ? 'done' : value.trim(); out.labels.status = line; }
    else if (/applied|submitted|date of application|application date|ಸಲ್ಲಿಸಿದ/.test(l)) { out.appliedOn = parseDate(value); out.labels.appliedOn = line; }
    else if (/^service|ಸೇವೆ/.test(l)) { out.service = value.trim(); out.labels.service = line; }
    else if (/time limit|due (in|within)|sakala days|ಕಾಲಮಿತಿ/.test(l)) { const d = asciiDigits(value).match(/\d+/); if (d) { out.timeLimit = Number(d[0]); out.labels.timeLimit = line; } }
    else if (/reason/.test(l) && out.status === 'rejected') out.labels.reason = line;
  }
  return out;
}
