// Words Mahiti listens for, in Kannada, Hindi and English (plus common
// romanised Kannada/Hindi, because speech engines often return those).
// Everything here is plain data so it can be tested without a browser.

const KN_DIGITS = '೦೧೨೩೪೫೬೭೮೯';
const HI_DIGITS = '०१२३४५६७८९';

// Turn Kannada and Devanagari digits into 0-9, trim, collapse spaces.
export function normalise(text) {
  if (!text) return '';
  let out = '';
  for (const ch of String(text)) {
    const k = KN_DIGITS.indexOf(ch);
    const h = HI_DIGITS.indexOf(ch);
    if (k >= 0) out += String(k);
    else if (h >= 0) out += String(h);
    else out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

// Lower-case and strip punctuation for matching only (never for display).
export function matchForm(text) {
  return normalise(text)
    .toLowerCase()
    .replace(/[.,!?;:"'“”‘’()\[\]{}।॥|-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Latin keywords must match whole words; Indic keywords match as substrings,
// because Kannada and Hindi attach suffixes (ರಸ್ತೆಯ, ರಸ್ತೆಗೆ, सड़कों).
function hasKeyword(m, kw) {
  const k = kw.toLowerCase();
  if (/^[a-z0-9 ]+$/.test(k)) {
    return new RegExp(`(^|\\s)${k.replace(/ /g, '\\s')}(\\s|$)`).test(m);
  }
  // Very short Indic words (ನೋ, ಹಾ, ना, जी) only count as whole words, so
  // ನೋಡಿ ("look") is not "no" and करना is not "ना".
  if ([...k].length <= 2) return m.split(' ').includes(k);
  return m.includes(k);
}

export function containsAny(text, keywords) {
  const m = matchForm(text);
  return keywords.some((kw) => hasKeyword(m, kw));
}

export const COMMANDS = {
  yes: ['yes', 'yeah', 'yep', 'correct', 'right', 'haan', 'han', 'haudu', 'howdu', 'sari', 'ಹೌದು', 'ಹೌದ', 'ಹೂಂ', 'ಹೂ', 'ಸರಿ', 'ಹಾ', 'ಹಾಂ', 'ಹಾಂ ಹೌದು', 'ಯೆಸ್', 'हाँ', 'हां', 'जी', 'सही', 'ठीक', 'यस'],
  no: ['no', 'nope', 'wrong', 'illa', 'beda', 'ಇಲ್ಲ', 'ಬೇಡ', 'ನೋ', 'ತಪ್ಪು', 'नहीं', 'नही', 'ना', 'गलत', 'ग़लत', 'नो'],
  ok: ['ok', 'okay', 'fine', 'good', 'next', 'keep', 'sari', 'aytu', 'ಸರಿ', 'ಓಕೆ', 'ಹೌದು', 'ಮುಂದೆ', 'ಆಯ್ತು', 'ಆಯಿತು', 'ಮುಂದಿನದು', 'ठीक', 'सही', 'आगे', 'ओके', 'हाँ', 'हां', 'अगला'],
  change: ['change', 'edit', 'modify', 'rewrite', 'badalisi', 'ಬದಲಿಸಿ', 'ಬದಲಾಯಿಸಿ', 'ಬದಲಿಸು', 'ಬದಲಾಯಿಸು', 'ಬದಲು', 'ಬದಲಾವಣೆ', 'ಬದಲಿಸ', 'ಚೇಂಜ್', 'बदल', 'बदलो', 'बदलें', 'चेंज'],
  remove: ['remove', 'delete', 'drop', 'tegedu', 'ತೆಗೆ', 'ತೆಗೆದು', 'ಬೇಡ', 'ರಿಮೂವ್', 'ಡಿಲೀಟ್', 'हटा', 'हटाओ', 'हटाएं', 'निकालो', 'रिमूव', 'डिलीट'],
  done: ['done', 'finish', 'finished', 'complete', 'that is all', 'mugiyitu', 'ಮುಗಿಯಿತು', 'ಮುಗೀತು', 'ಮುಗಿತು', 'ಮುಗಿದಿದೆ', 'ಸಾಕು', 'ಅಷ್ಟೇ', 'ಅಷ್ಟೆ', 'ಡನ್', 'हो गया', 'होगया', 'बस', 'ख़त्म', 'खत्म', 'डन'],
  add: ['add', 'another', 'serisi', 'ಸೇರಿಸಿ', 'ಸೇರಿಸು', 'ಇನ್ನೊಂದು', 'ಆಡ್', 'जोड़ो', 'जोड़ें', 'जोड़', 'एक और'],
  restart: ['start again', 'restart', 'start over', 'new request', 'ಮತ್ತೆ ಶುರು', 'ಮೊದಲಿನಿಂದ', 'ಹೊಸದಾಗಿ ಶುರು', 'फिर से शुरू', 'दोबारा शुरू', 'शुरू से'],
  back: ['go back', 'back', 'previous', 'ಹಿಂದೆ', 'ಹಿಂದಕ್ಕೆ', 'पीछे', 'वापस'],
  stop: ['stop', 'quiet', 'ನಿಲ್ಲಿಸಿ', 'ನಿಲ್ಲಿಸು', 'ಸ್ಟಾಪ್', 'रुको', 'बंद करो', 'स्टॉप'],
  first: ['first', 'one', '1', '1st', 'modalu', 'ಮೊದಲ', 'ಮೊದಲನೆ', 'ಒಂದು', 'ಒಂದನೆ', 'पहला', 'पहले', 'पहली', 'एक'],
  second: ['second', 'two', '2', '2nd', 'eradu', 'ಎರಡ', 'ಎರಡನೆ', 'दूसरा', 'दूसरे', 'दूसरी', 'दो'],
};

// Short replies only: a long sentence that happens to contain "sari"
// is content, not a command.
export function isCommand(text, name, maxWords = 4) {
  const m = matchForm(text);
  if (!m) return false;
  if (m.split(' ').length > maxWords) return false;
  return containsAny(m, COMMANDS[name]);
}

// First matching command from a priority list.
export function pickCommand(text, names, maxWords = 4) {
  for (const n of names) if (isCommand(text, n, maxWords)) return n;
  return null;
}

const LANG_WORDS = {
  kn: ['kannada', 'ಕನ್ನಡ', 'कन्नड़', 'कन्नड'],
  hi: ['hindi', 'ಹಿಂದಿ', 'हिंदी', 'हिन्दी'],
  en: ['english', 'ಇಂಗ್ಲಿಷ್', 'ಇಂಗ್ಲೀಷ್', 'इंग्लिश', 'अंग्रेज़ी', 'अंग्रेजी'],
};

// "Kannada" / "Hindi" / "English" said on its own switches language.
export function detectLanguageSwitch(text) {
  const m = matchForm(text);
  if (!m || m.split(' ').length > 2) return null;
  for (const [code, words] of Object.entries(LANG_WORDS)) {
    if (words.some((w) => m === w.toLowerCase() || m === `${w.toLowerCase()} please`)) return code;
  }
  return null;
}

// Karnataka city corporations (Mahanagara Palike) outside Bengaluru.
// Any other town gets the generic "city corporation / municipal council"
// wording with the spoken place, never Bengaluru by default.
export const TOWNS = {
  mysuru: { en: 'Mysuru', kn: 'ಮೈಸೂರು', hi: 'मैसूरु', keys: ['mysuru', 'mysore', 'ಮೈಸೂರ', 'मैसूर'] },
  hubballi_dharwad: { en: 'Hubballi-Dharwad', kn: 'ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ', hi: 'हुब्बल्ली-धारवाड़', keys: ['hubballi', 'hubli', 'dharwad', 'ಹುಬ್ಬಳ್ಳಿ', 'ಧಾರವಾಡ', 'हुबली', 'धारवाड़'] },
  mangaluru: { en: 'Mangaluru', kn: 'ಮಂಗಳೂರು', hi: 'मंगलुरु', keys: ['mangaluru', 'mangalore', 'ಮಂಗಳೂರ', 'मंगलुरु', 'मंगलौर'] },
  belagavi: { en: 'Belagavi', kn: 'ಬೆಳಗಾವಿ', hi: 'बेलगावी', keys: ['belagavi', 'belgaum', 'ಬೆಳಗಾವಿ', 'बेलगाम', 'बेलगावी'] },
  kalaburagi: { en: 'Kalaburagi', kn: 'ಕಲಬುರಗಿ', hi: 'कलबुर्गी', keys: ['kalaburagi', 'gulbarga', 'ಕಲಬುರಗಿ', 'ಕಲಬುರ್ಗಿ', 'कलबुर्गी', 'गुलबर्गा'] },
  ballari: { en: 'Ballari', kn: 'ಬಳ್ಳಾರಿ', hi: 'बल्लारी', keys: ['ballari', 'bellary', 'ಬಳ್ಳಾರಿ', 'बेल्लारी', 'बल्लारी'] },
  vijayapura: { en: 'Vijayapura', kn: 'ವಿಜಯಪುರ', hi: 'विजयपुरा', keys: ['vijayapura', 'bijapur', 'ವಿಜಯಪುರ', 'बीजापुर', 'विजयपुरा'] },
  shivamogga: { en: 'Shivamogga', kn: 'ಶಿವಮೊಗ್ಗ', hi: 'शिवमोग्गा', keys: ['shivamogga', 'shimoga', 'ಶಿವಮೊಗ್ಗ', 'शिमोगा', 'शिवमोग्गा'] },
  tumakuru: { en: 'Tumakuru', kn: 'ತುಮಕೂರು', hi: 'तुमकुरु', keys: ['tumakuru', 'tumkur', 'ತುಮಕೂರ', 'तुमकुर', 'तुमकूर'] },
  davanagere: { en: 'Davanagere', kn: 'ದಾವಣಗೆರೆ', hi: 'दावणगेरे', keys: ['davanagere', 'davangere', 'ದಾವಣಗೆರೆ', 'दावणगेरे'] },
};

const BENGALURU = ['bengaluru', 'bangalore', 'bbmp', 'gba', 'ಬೆಂಗಳೂರು', 'ಬೆಂಗಳೂರ', 'बेंगलुरु', 'बैंगलोर', 'बेंगलूरु'];

export function isBengaluru(place) {
  const m = matchForm(place);
  return BENGALURU.some((k) => hasKeyword(m, k));
}

// The city corporation town named in the place, or null.
export function townOf(place) {
  const m = matchForm(place);
  for (const [id, t] of Object.entries(TOWNS)) if (t.keys.some((k) => hasKeyword(m, k))) return { id, ...t };
  return null;
}

export const PLACE_HINTS = {
  urban: ['ward', 'bbmp', 'gba', 'corporation', 'municipal', 'cmc', 'tmc', 'bengaluru', 'bangalore', 'ವಾರ್ಡ್', 'ಬೆಂಗಳೂರು', 'ಪಾಲಿಕೆ', 'ನಗರಸಭೆ', 'ಪುರಸಭೆ', 'वार्ड', 'बेंगलुरु', 'बैंगलोर', 'नगर निगम', 'नगर परिषद'],
  rural: ['village', 'gram', 'grama', 'panchayat', 'halli', 'ಗ್ರಾಮ', 'ಹಳ್ಳಿ', 'ಪಂಚಾಯಿತಿ', 'ಪಂಚಾಯತ್', 'ಊರು', 'गाँव', 'गांव', 'ग्राम', 'पंचायत'],
};

// Wards and city corporation towns go to the city; villages to the gram
// panchayat. Returns 'urban', 'rural' or null (ask the user).
export function placeKind(place) {
  // A village picked from the LGD list names its Grama Panchayat.
  if (/ಗ್ರಾಮ ಪಂಚಾಯಿತಿ|gram(a)? panchayat/i.test(String(place ?? ''))) return 'rural';
  const m = matchForm(place);
  const urban = PLACE_HINTS.urban.some((k) => hasKeyword(m, k)) || Boolean(townOf(place));
  const rural = PLACE_HINTS.rural.some((k) => hasKeyword(m, k)) || /halli\b|ಹಳ್ಳಿ/.test(m);
  if (urban && !rural) return 'urban';
  if (rural && !urban) return 'rural';
  return null;
}

export function wordCount(text) {
  const m = matchForm(text);
  return m ? m.split(' ').length : 0;
}

// ---- spoken numbers (ward numbers 1-200) ----------------------------------

const KN_UNITS = ['', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು'];
// Vowel-initial units join a ten as a vowel sign: ಇಪ್ಪತ್ತ + ಒಂದು = ಇಪ್ಪತ್ತೊಂದು.
const KN_JOIN = { 1: 'ೊಂದು', 2: 'ೆರಡು', 5: 'ೈದು', 6: 'ಾರು', 7: 'ೇಳು', 8: 'ೆಂಟು', 9: 'ೊಂಬತ್ತು' };
const KN_TEENS = {
  10: 'ಹತ್ತು', 11: 'ಹನ್ನೊಂದು', 12: 'ಹನ್ನೆರಡು', 13: 'ಹದಿಮೂರು', 14: 'ಹದಿನಾಲ್ಕು', 15: 'ಹದಿನೈದು',
  16: 'ಹದಿನಾರು', 17: 'ಹದಿನೇಳು', 18: 'ಹದಿನೆಂಟು', 19: 'ಹತ್ತೊಂಬತ್ತು',
};
const KN_TENS = { 20: 'ಇಪ್ಪತ್ತು', 30: 'ಮೂವತ್ತು', 40: 'ನಲವತ್ತು', 50: 'ಐವತ್ತು', 60: 'ಅರವತ್ತು', 70: 'ಎಪ್ಪತ್ತು', 80: 'ಎಂಬತ್ತು', 90: 'ತೊಂಬತ್ತು' };
const EN_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const NUMBER_WORDS = (() => {
  const m = new Map();
  KN_UNITS.forEach((w, i) => { if (w) m.set(w, i); });
  for (const [n, w] of Object.entries(KN_TEENS)) m.set(w, Number(n));
  m.set('ಹನ್ನೊಂದು', 11);
  for (const [n, w] of Object.entries(KN_TENS)) {
    const t = Number(n);
    m.set(w, t);
    const open = w.slice(0, -1); // ಇಪ್ಪತ್ತ
    const closed = w.replace(/ತ್ತು$/, 'ತ್'); // ಇಪ್ಪತ್
    for (let u = 1; u <= 9; u += 1) {
      if (KN_JOIN[u]) m.set(open + KN_JOIN[u], t + u);
      else {
        m.set(open + KN_UNITS[u], t + u); // ಇಪ್ಪತ್ತಮೂರು
        m.set(closed + KN_UNITS[u], t + u); // ಇಪ್ಪತ್ಮೂರು
      }
    }
  }
  for (const [w, n] of Object.entries(EN_WORDS)) m.set(w, n);
  // Longest first, so ಹದಿನಾಲ್ಕು wins over ನಾಲ್ಕು.
  return [...m.entries()].sort((a, b) => b[0].length - a[0].length);
})();

const HUNDRED = ['ನೂರಾ', 'ನೂರ', 'ನೂರು', 'hundred'];

function wordNumber(token) {
  for (const [w, n] of NUMBER_WORDS) if (token.startsWith(w)) return n;
  return null;
}

// Every number in the text, in order: digits (any script) and spoken
// Kannada/English number words up to 200 ("ನೂರ ಹನ್ನೆರಡು" = 112).
export function spokenNumbers(text) {
  const raw = rawNumbers(text);
  // "twenty four" / "ಇಪ್ಪತ್ತು ನಾಲ್ಕು" said as two words is one number.
  const out = [];
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[i + 1];
    if (a.word && b?.word && a.n % 10 === 0 && a.n >= 20 && a.n <= 90 && b.n >= 1 && b.n <= 9 && b.at === a.at + 1) { out.push(a.n + b.n); i += 1; } else out.push(a.n);
  }
  return out;
}

function rawNumbers(text) {
  const tokens = matchForm(text).split(' ').filter(Boolean);
  const out = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const digits = tok.match(/\d+/);
    if (digits) { out.push({ n: Number(digits[0]), at: i }); continue; }
    if (tok.startsWith('ಇನ್ನೂರು')) { out.push({ n: 200, at: i }); continue; }
    if (HUNDRED.some((h) => tok === h || tok.startsWith(h))) {
      const next = tokens[i + 1] ? wordNumber(tokens[i + 1]) ?? (tokens[i + 1].match(/^\d+/) ? Number(tokens[i + 1].match(/^\d+/)[0]) : null) : null;
      if (next !== null && next < 100) { out.push({ n: 100 + next, at: i }); i += 1; } else out.push({ n: 100, at: i });
      continue;
    }
    const n = wordNumber(tok);
    if (n !== null) out.push({ n, at: i, word: true });
  }
  return out;
}

export const WARD_WORDS = ['ward', 'ವಾರ್ಡ್', 'ವಾರ್ಡು', 'वार्ड'];

// "ವಾರ್ಡ್ ಹನ್ನೆರಡು, ಜಯನಗರ" -> "ವಾರ್ಡ್ 12, ಜಯನಗರ", so wards always show as digits.
export function wardDigits(place) {
  const s = normalise(place);
  const re = new RegExp(`(${WARD_WORDS.join('|')})(\\s*(?:no\\.?|number|ನಂಬರ್|ನಂಬರು|ನಂ\\.?|ಸಂಖ್ಯೆ|नंबर|नं\\.?)?\\s*)([^\\s,]+(?:\\s+[^\\s,]+)?)`, 'i');
  const m = s.match(re);
  if (!m || /\d/.test(m[3])) return s;
  const parts = m[3].split(' ');
  // Only "ನೂರ ಹನ್ನೆರಡು" (a hundred and twelve) spans two words; otherwise the
  // second word is the area or town and must be kept.
  const takes = /^(ನೂರ|hundred)/.test(parts[0]) && parts.length > 1 ? [2] : [1];
  for (const take of takes) {
    const phrase = parts.slice(0, take).join(' ');
    const nums = spokenNumbers(phrase);
    if (nums.length === 1 || (nums.length === 2 && nums[0] === 100)) {
      const n = nums.length === 2 ? 100 + nums[1] : nums[0];
      return s.replace(m[0], `${m[1]}${m[2] || ' '}${n}${take < parts.length ? ` ${parts.slice(take).join(' ')}` : ''}`).replace(/\s+/g, ' ');
    }
  }
  return s;
}

export function wardNumber(text) {
  const s = wardDigits(text);
  const re = new RegExp(`(?:${WARD_WORDS.join('|')})\\s*(?:no\\.?|number|ನಂಬರ್|ನಂಬರು|ನಂ\\.?|ಸಂಖ್ಯೆ|नंबर|नं\\.?)?\\s*(\\d+)`, 'i');
  const m = s.match(re);
  return m ? Number(m[1]) : null;
}

export function hasWardWord(text) {
  return containsAny(text, WARD_WORDS);
}

// Fields that can be changed by naming them during review.
export const FIELD_WORDS = {
  name: ['name', 'ಹೆಸರ', 'नाम'],
  address: ['address', 'ವಿಳಾಸ', 'पता', 'पते'],
  period: ['period', 'ಅವಧಿ', 'अवधि'],
  place: ['place', 'location', 'ಸ್ಥಳ', 'ಊರು', 'जगह', 'स्थान'],
  bpl: ['bpl', 'ಬಿಪಿಎಲ್', 'बीपीएल'],
};

const FILLER = new Set([
  'change', 'edit', 'to', 'my', 'the', 'is', 'should', 'be', 'make', 'it', 'please', 'set', 'not', 'from',
  'ಎಂದು', 'ಅಂತ', 'ಮಾಡಿ', 'ಮಾಡು', 'ನನ್ನ', 'ನಮ್ಮ', 'ಅಲ್ಲ',
  'को', 'करो', 'कर', 'दो', 'दीजिए', 'मेरा', 'मेरी', 'है', 'नहीं',
]);
const CHANGE_STEMS = ['ಬದಲ', 'बदल'];

function fieldIn(token) {
  for (const [f, words] of Object.entries(FIELD_WORDS)) {
    if (words.some((w) => (/^[a-z]+$/.test(w) ? token === w : token.includes(w)))) return f;
  }
  return null;
}

// "change the place to Gubbi" -> { field: 'place', value: 'Gubbi' }
// "ಹೆಸರು ಬದಲಿಸಿ"            -> { field: 'name', value: '' } (ask for it)
// Returns null when no field is named.
export function parseFieldEdit(text) {
  const s = normalise(text);
  const tokens = s.split(' ');
  let field = null;
  let at = -1;
  tokens.forEach((tok, i) => {
    if (field) return;
    const f = fieldIn(matchForm(tok));
    if (f) { field = f; at = i; }
  });
  if (!field) return null;
  // "X ಅಲ್ಲ, Y" / "not X, Y": the new value comes after the negation.
  let rest = tokens.slice(at + 1);
  const before = tokens.slice(0, at);
  const neg = rest.findIndex((tok) => ['ಅಲ್ಲ', 'not', 'नहीं'].includes(matchForm(tok)));
  if (neg >= 0 && neg < rest.length - 1) rest = rest.slice(neg + 1);
  const toIdx = rest.findIndex((tok) => matchForm(tok) === 'to');
  if (toIdx >= 0) rest = rest.slice(toIdx + 1);
  const keep = (tok) => {
    const m = matchForm(tok);
    return m && !FILLER.has(m) && !CHANGE_STEMS.some((c) => m.includes(c)) && !fieldIn(m);
  };
  let words = rest.filter(keep);
  if (!words.length) words = before.filter(keep);
  const value = words.join(' ').replace(/^[,.\s]+|[,.\s]+$/g, '');
  return { field, value };
}

// ---- turn-taking (from the Ruko listening layer) ------------------------
// A sentence that ends on a filler, a joining word, "ward" with no number,
// or a "not" waiting for its correction is not finished: wait longer.

const TRAILING = [
  // Kannada
  'ಅಂದ್ರೆ', 'ಅಂದರೆ', 'ಏನಂದ್ರೆ', 'ಮತ್ತು', 'ಆಮೇಲೆ', 'ಅದು', 'ಹಾಗೆ', 'ಅಂದ್ರೆ', 'ಉಂ', 'ಅ', 'ಅಲ್ಲ', 'ಅಲ್ಲಾ', 'ನಮ್ಮ', 'ನನ್ನ', 'ವಾರ್ಡ್', 'ನಂಬರ್', 'ಗ್ರಾಮ', 'ಹೆಸರು',
  // Hindi
  'मतलब', 'वो', 'और', 'तो', 'कि', 'नहीं', 'मेरा', 'मेरी', 'हमारा', 'वार्ड', 'नंबर',
  // romanised and English
  'matlab', 'woh', 'aur', 'toh', 'nahi', 'and', 'so', 'um', 'uh', 'like', 'the', 'of', 'to', 'in', 'my', 'our', 'not', 'ward', 'number', 'from', 'since',
];

export function turnLooksIncomplete(text) {
  const m = matchForm(text);
  if (!m) return true;
  const last = m.split(' ').pop();
  return TRAILING.includes(last);
}

// "ತುಮಕೂರು ಅಲ್ಲ, ಗುಬ್ಬಿ" / "15 nahi 50" / "Friday, sorry, Saturday": keep
// what comes after the correction. Only for short answers (place, name,
// period), never for the request itself.
export function selfCorrected(text) {
  const s = normalise(text);
  const m = s.match(/^(.{1,40}?)[,\s]+(ಅಲ್ಲ|ಅಲ್ಲಾ|नहीं|nahi|nahin|not|sorry)[,.\s]+(.+)$/i);
  if (!m) return s;
  if (wordCount(m[1]) > 4 || wordCount(m[3]) < 1) return s;
  return m[3].trim();
}


// ---- Karnataka government words that speech engines mishear --------------
// Chrome does not know these words and returns everyday words instead
// ("ಇ-ಖಾತಾ ಮಾಡಿಸಬೇಕು" comes back as "ಈಗ ಅರ್ಥ ಮಾಡಿಸಬೇಕು"). Each fix needs
// the surrounding context, so ordinary sentences are left alone.
const DOMAIN_FIXES = [
  [/(ಈಗ|ಇಗ|ಈ)\s*(ಅರ್ಥ|ಕಥಾ|ಕತಾ|ಖತಾ|ಖಾತ|ಕಾತ|ಗತ|ಗಾತ)(?=\s*(ಮಾಡಿಸ|ಮಾಡಿಸಿ|ಬೇಕು|ಅರ್ಜಿ|ಆಗಿಲ್ಲ|ಸಿಕ್ಕಿಲ್ಲ|ಕೊಟ್ಟಿಲ್ಲ|ಬಂದಿಲ್ಲ|ಗೆ|ದ|$))/g, 'ಇ-ಖಾತಾ'],
  [/\b(e[\s-]?(k|kh)at+h?a|ekhata|e katha|equator)\b/gi, 'ಇ-ಖಾತಾ'],
  [/ಇ\s*-?\s*ಖಾತೆ(?=\s*(ಮಾಡಿಸ|ಬೇಕು|ಅರ್ಜಿ|ಆಗಿಲ್ಲ|ಸಿಕ್ಕಿಲ್ಲ))/g, 'ಇ-ಖಾತಾ'],
  [/(ಈ|ಇ)\s*ಸ್ವತ್ತು/g, 'ಇ-ಸ್ವತ್ತು'],
  [/ಪಾಣಿ|ಪಹಣಿ|ಪಹಾಣಿ/g, 'ಪಹಣಿ'],
  [/\b(r\s*t\s*c)\b/gi, 'ಆರ್‌ಟಿಸಿ'],
  [/ಸೇವಾ\s*ಸಿಂಧು|ಸೇವ\s*ಸಿಂದು|ಸೇವಾ\s*ಸಿಂದು/g, 'ಸೇವಾ ಸಿಂಧು'],
  [/ಗ್ರಹ\s*ಲಕ್ಷ್ಮಿ|ಗೃಹ\s*ಲಕ್ಷ್ಮೀ|ಗೃಹ\s*ಲಕ್ಷ್ಮಿ/g, 'ಗೃಹಲಕ್ಷ್ಮಿ'],
  [/ಗ್ರಹ\s*ಜ್ಯೋತಿ|ಗೃಹ\s*ಜ್ಯೋತಿ/g, 'ಗೃಹಜ್ಯೋತಿ'],
];

export function fixDomainWords(text) {
  let out = String(text ?? '');
  for (const [re, to] of DOMAIN_FIXES) out = out.replace(re, to);
  return out;
}

// Words the second listener is told to expect.
export const DOMAIN_HINTS = 'ಇ-ಖಾತಾ (e-Khata), ಇ-ಸ್ವತ್ತು, ಪಹಣಿ (RTC), ಸೇವಾ ಸಿಂಧು, ಗೃಹಲಕ್ಷ್ಮಿ, ಗೃಹಜ್ಯೋತಿ, ಪಡಿತರ ಚೀಟಿ, ಪಿಂಚಣಿ, ಮಾಹಿತಿ ಹಕ್ಕು, ವಾರ್ಡ್, ಗ್ರಾಮ ಪಂಚಾಯಿತಿ';
