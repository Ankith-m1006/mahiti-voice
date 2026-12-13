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
