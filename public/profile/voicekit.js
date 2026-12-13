// Voice-first profile building blocks, all offline and testable:
// name spellings to choose from, spoken digits and dates, Aadhaar
// (Verhoeff), mobile and IFSC checks, and bank names from IFSC codes.

import { transliterate, hasIndic, asciiDigits } from '../../extension/lib/formkit.js';

// ---------- names: up to 3 spellings, each in both scripts ----------
// Rule-based English spellings of a Kannada name: t/th, final a, long
// vowels (i/ee, u/oo), sh/s. The recogniser's own alternatives come first.
export function spellingVariants(en) {
  const out = [en];
  const add = (v) => { if (v && !out.includes(v)) out.push(v); };
  if (/t$/i.test(en)) add(`${en}h`);
  if (/th$/i.test(en)) add(en.replace(/h$/i, ''));
  if (/[^aeiou]$/i.test(en)) add(`${en}a`);
  if (/a$/i.test(en)) add(en.replace(/a$/i, ''));
  if (/i/.test(en)) add(en.replace(/i(?!.*i)/, 'ee'));
  if (/u/.test(en)) add(en.replace(/u(?!.*u)/, 'oo'));
  if (/sh/i.test(en)) add(en.replace(/sh/i, 's'));
  if (/dd/.test(en)) add(en.replace('dd', 'd'));
  return out;
}

const cap = (s) => s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());

// alts: what the recogniser heard (best first). model: optional list of
// { kn, en } from a model. Returns up to 3 distinct { kn, en }.
export function nameCandidates(alts, model = []) {
  const seen = new Set();
  const out = [];
  const push = (kn, en) => {
    const e = cap(String(en ?? '').trim().replace(/\s+/g, ' '));
    if (!e || !/^[A-Za-z .'-]+$/.test(e) || seen.has(e.toLowerCase())) return;
    seen.add(e.toLowerCase());
    out.push({ kn: String(kn ?? '').trim() || e, en: e });
  };
  const heard = (alts ?? []).map((a) => String(a).trim()).filter(Boolean);
  const first = heard[0] ?? '';
  const knFirst = hasIndic(first) ? first : '';
  for (const m of model ?? []) push(m.kn || knFirst, m.en);
  for (const h of heard) push(hasIndic(h) ? h : knFirst, hasIndic(h) ? transliterate(h) : h);
  // A spelling that adds a final "a" (Ankit -> Ankita) is the long-a name in
  // Kannada too (ಅಂಕಿತ್ -> ಅಂಕಿತಾ).
  const knFor = (kn, base, v) => (kn && /್$/.test(kn) && v.toLowerCase() === `${base.toLowerCase()}a` ? `${kn.slice(0, -1)}ಾ` : kn);
  for (const h of heard) {
    const base = hasIndic(h) ? transliterate(h) : h;
    for (const v of spellingVariants(base)) push(knFor(hasIndic(h) ? h : knFirst, base, v), v);
  }
  return out.slice(0, 3);
}

export function pickNumber(text) {
  const t = String(text).toLowerCase();
  if (/ಯಾವುದೂ|none|neither|ಬೇರೆ|ಅಲ್ಲ/.test(t)) return 0;
  if (/ಮೂರು|ಮೂರನೆ|third|three|\b3\b/.test(t)) return 3;
  if (/ಎರಡು|ಎರಡನೆ|second|two|\b2\b/.test(t)) return 2;
  if (/ಒಂದು|ಮೊದಲ|first|one|\b1\b/.test(t)) return 1;
  return null;
}

// ---------- digits as spoken ----------
const DIGIT_WORDS = {
  0: ['ಸೊನ್ನೆ', 'ಸೊನ್ನ', 'ಶೂನ್ಯ', 'ಝೀರೋ', 'ಜೀರೋ', 'zero', 'oh', 'o', 'शून्य', 'ज़ीरो', 'जीरो'],
  1: ['ಒಂದು', 'ಒನ್', 'one', 'एक'], 2: ['ಎರಡು', 'ಟೂ', 'two', 'दो'], 3: ['ಮೂರು', 'ತ್ರೀ', 'three', 'तीन'],
  4: ['ನಾಲ್ಕು', 'ಫೋರ್', 'four', 'चार'], 5: ['ಐದು', 'ಫೈವ್', 'five', 'पांच', 'पाँच'], 6: ['ಆರು', 'ಸಿಕ್ಸ್', 'six', 'छह', 'छः'],
  7: ['ಏಳು', 'ಸೆವೆನ್', 'seven', 'सात'], 8: ['ಎಂಟು', 'ಎಯ್ಟ್', 'ಏಟ್', 'eight', 'आठ'], 9: ['ಒಂಬತ್ತು', 'ನೈನ್', 'nine', 'नौ'],
};
const WORD_TO_DIGIT = new Map(Object.entries(DIGIT_WORDS).flatMap(([d, ws]) => ws.map((w) => [w, d])));
const REPEAT = { 'double': 2, 'ಡಬಲ್': 2, 'डबल': 2, 'triple': 3, 'ಟ್ರಿಪಲ್': 3, 'ट्रिपल': 3 };

// "ಒಂಬತ್ತು ಎಂಟು ಡಬಲ್ ಏಳು" -> "98777"; Kannada digits and plain digits too.
export function spokenDigits(text) {
  const tokens = asciiDigits(text).toLowerCase().replace(/[,.\-–]/g, ' ').split(/\s+/).filter(Boolean);
  let out = '';
  let rep = 1;
  for (const tok of tokens) {
    if (REPEAT[tok]) { rep = REPEAT[tok]; continue; }
    let d = null;
    if (/^\d+$/.test(tok)) d = tok;
    else if (WORD_TO_DIGIT.has(tok)) d = WORD_TO_DIGIT.get(tok);
    if (d === null) continue;
    out += rep > 1 ? d[0].repeat(rep) + d.slice(1) : d;
    rep = 1;
  }
  return out;
}

export function groupDigits(digits, kind) {
  const d = String(digits).replace(/\D/g, '');
  const sizes = kind === 'aadhaar' ? [4, 4, 4] : kind === 'mobile' ? [5, 5] : null;
  if (sizes) { const g = []; let i = 0; for (const n of sizes) { if (i < d.length) g.push(d.slice(i, i + n)); i += n; } if (i < d.length) g.push(d.slice(i)); return g; }
  return d.match(/.{1,4}/g) ?? [];
}

// ---------- validators ----------
const VD = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const VP = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
export function verhoeffValid(num) {
  let c = 0;
  const d = String(num).split('').reverse().map(Number);
  for (let i = 0; i < d.length; i += 1) c = VD[c][VP[i % 8][d[i]]];
  return c === 0;
}

// { ok, missing, reason }: missing = how many more digits to ask for.
export function checkNumber(kind, digits) {
  const d = String(digits).replace(/\D/g, '');
  const need = { aadhaar: 12, mobile: 10 }[kind];
  if (need && d.length < need) return { ok: false, missing: need - d.length, reason: 'short' };
  if (need && d.length > need) return { ok: false, missing: 0, reason: 'long' };
  if (kind === 'aadhaar' && (/^[01]/.test(d) || !verhoeffValid(d))) return { ok: false, missing: 0, reason: 'checksum' };
  if (kind === 'mobile' && !/^[6-9]/.test(d)) return { ok: false, missing: 0, reason: 'format' };
  if (kind === 'bank_account' && (d.length < 9 || d.length > 18)) return { ok: false, missing: 0, reason: 'length' };
  return { ok: true, missing: 0, reason: null };
}

// ---------- IFSC, spelled letter by letter ----------
const LETTERS = {
  A: ['ಎ', 'ಏ', 'a', 'ay'], B: ['ಬಿ', 'ಬೀ', 'b', 'bee'], C: ['ಸಿ', 'ಸೀ', 'c', 'see'], D: ['ಡಿ', 'ಡೀ', 'd', 'dee'], E: ['ಇ', 'ಈ', 'e'],
  F: ['ಎಫ್', 'f', 'ef'], G: ['ಜಿ', 'ಜೀ', 'g', 'gee'], H: ['ಎಚ್', 'ಹೆಚ್', 'h'], I: ['ಐ', 'i'], J: ['ಜೆ', 'ಜೇ', 'j', 'jay'],
  K: ['ಕೆ', 'ಕೇ', 'k', 'kay'], L: ['ಎಲ್', 'l', 'el'], M: ['ಎಂ', 'ಎಮ್', 'm', 'em'], N: ['ಎನ್', 'n', 'en'], O: ['ಓ'],
  P: ['ಪಿ', 'ಪೀ', 'p', 'pee'], Q: ['ಕ್ಯೂ', 'q', 'queue'], R: ['ಆರ್', 'r', 'are'], S: ['ಎಸ್', 's', 'es'], T: ['ಟಿ', 'ಟೀ', 't', 'tee'],
  U: ['ಯು', 'ಯೂ', 'u', 'you'], V: ['ವಿ', 'ವೀ', 'v', 'vee'], W: ['ಡಬ್ಲ್ಯೂ', 'ಡಬ್ಲ್ಯು', 'w'], X: ['ಎಕ್ಸ್', 'x', 'ex'], Y: ['ವೈ', 'y', 'why'], Z: ['ಜೆಡ್', 'ಝೆಡ್', 'z', 'zed'],
};
const LETTER_OF = new Map(Object.entries(LETTERS).flatMap(([L, ws]) => ws.map((w) => [w, L])));

export function spokenIfsc(text) {
  const toks = asciiDigits(text).replace(/[,.\-]/g, ' ').split(/\s+/).filter(Boolean);
  let out = '';
  let posZero = false;
  for (const raw of toks) {
    const t = raw.toLowerCase();
    if (/^[a-z]{2,}$/i.test(raw) && !LETTER_OF.has(t) && !WORD_TO_DIGIT.has(t)) { out += raw.toUpperCase(); continue; } // "SBIN" said as a word
    if (/^\d+$/.test(t)) { out += t; continue; }
    // After 4 letters the 5th character is always 0, so "o" there is zero.
    posZero = out.length === 4;
    if (posZero && (t === 'o' || t === 'ಓ')) { out += '0'; continue; }
    if (WORD_TO_DIGIT.has(t) && !(t === 'o' && out.length < 4)) { out += WORD_TO_DIGIT.get(t); continue; }
    if (LETTER_OF.has(t)) { out += LETTER_OF.get(t); continue; }
    if (/^[a-z]$/.test(t)) out += t.toUpperCase();
  }
  return out;
}

export function ifscValid(code) {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(code));
}

// ---------- dates as spoken ----------
const MONTHS = [
  ['jan', 'ಜನವರಿ', 'जनवरी'], ['feb', 'ಫೆಬ್ರವರಿ', 'ಫೆಬ್ರುವರಿ', 'फ़रवरी', 'फरवरी'], ['mar', 'ಮಾರ್ಚ್', 'मार्च'], ['apr', 'ಏಪ್ರಿಲ್', 'अप्रैल'],
  ['may', 'ಮೇ', 'मई'], ['jun', 'ಜೂನ್', 'जून'], ['jul', 'ಜುಲೈ', 'जुलाई'], ['aug', 'ಆಗಸ್ಟ್', 'ಆಗಷ್ಟ್', 'अगस्त'],
  ['sep', 'ಸೆಪ್ಟೆಂಬರ್', 'सितंबर'], ['oct', 'ಅಕ್ಟೋಬರ್', 'अक्टूबर'], ['nov', 'ನವೆಂಬರ್', 'नवंबर'], ['dec', 'ಡಿಸೆಂಬರ್', 'दिसंबर'],
];
const KN_HUNDREDS = [['ಒಂಬೈನೂರ', 900], ['ಒಂಬತ್ತುನೂರ', 900], ['ಒಂಬೈನೂರು', 900], ['ಎಂಟುನೂರ', 800], ['ಎಂಟ್ನೂರ', 800], ['ಏಳುನೂರ', 700], ['ಏಳ್ನೂರ', 700], ['ಆರುನೂರ', 600], ['ಆರ್ನೂರ', 600], ['ಐನೂರ', 500], ['ನಾನೂರ', 400], ['ಮುನ್ನೂರ', 300], ['ಇನ್ನೂರ', 200], ['ನೂರ', 100]];
const KN_SMALL = [['ಹತ್ತೊಂಬತ್ತು', 19], ['ಹದಿನೆಂಟು', 18], ['ಹದಿನೇಳು', 17], ['ಹದಿನಾರು', 16], ['ಹದಿನೈದು', 15], ['ಹದಿನಾಲ್ಕು', 14], ['ಹದಿಮೂರು', 13], ['ಹನ್ನೆರಡು', 12], ['ಹನ್ನೊಂದು', 11], ['ಹತ್ತು', 10],
  ['ತೊಂಬತ್ತು', 90], ['ಎಂಬತ್ತು', 80], ['ಎಪ್ಪತ್ತು', 70], ['ಅರವತ್ತು', 60], ['ಐವತ್ತು', 50], ['ನಲವತ್ತು', 40], ['ಮೂವತ್ತು', 30], ['ಇಪ್ಪತ್ತು', 20],
  ['ಒಂಬತ್ತು', 9], ['ಎಂಟು', 8], ['ಏಳು', 7], ['ಆರು', 6], ['ಐದು', 5], ['ನಾಲ್ಕು', 4], ['ಮೂರು', 3], ['ಎರಡು', 2], ['ಒಂದು', 1]];
const TENS_JOIN = { 'ಇಪ್ಪತ್ತ': 20, 'ಇಪ್ಪತ್': 20, 'ಮೂವತ್ತ': 30, 'ಮೂವತ್': 30, 'ನಲವತ್ತ': 40, 'ನಲವತ್': 40, 'ಐವತ್ತ': 50, 'ಐವತ್': 50, 'ಅರವತ್ತ': 60, 'ಅರವತ್': 60, 'ಎಪ್ಪತ್ತ': 70, 'ಎಪ್ಪತ್': 70, 'ಎಂಬತ್ತ': 80, 'ಎಂಬತ್': 80, 'ತೊಂಬತ್ತ': 90, 'ತೊಂಬತ್': 90 };
const UNIT_SIGN = { 'ೊಂದು': 1, 'ೆರಡು': 2, 'ಮೂರು': 3, 'ನಾಲ್ಕು': 4, 'ೈದು': 5, 'ಾರು': 6, 'ೇಳು': 7, 'ೆಂಟು': 8, 'ೊಂಬತ್ತು': 9 };

function knWordValue(tok) {
  for (const [stem, v] of Object.entries(TENS_JOIN)) {
    if (tok.startsWith(stem) && tok.length > stem.length) {
      const rest = tok.slice(stem.length);
      for (const [u, n] of Object.entries(UNIT_SIGN)) if (rest.startsWith(u)) return v + n;
    }
  }
  for (const [w, v] of KN_SMALL) if (tok.startsWith(w)) return v;
  return null;
}

// A number said in Kannada words, e.g. "ಸಾವಿರದ ಒಂಬೈನೂರ ಐವತ್ತು" = 1950,
// "ಎರಡು ಸಾವಿರದ ಹತ್ತು" = 2010, "ಹತ್ತೊಂಬತ್ತು ನೂರ ಐವತ್ತು" = 1950.
export function knNumber(text) {
  const toks = String(text).split(/\s+/).filter(Boolean);
  let total = 0; let cur = 0; let any = false;
  for (const tok of toks) {
    if (/^ಸಾವಿರ/.test(tok)) { total += (cur || 1) * 1000; cur = 0; any = true; continue; }
    const h = KN_HUNDREDS.find(([w]) => tok.startsWith(w));
    if (h) { if (h[1] === 100 && cur > 0) { total += cur * 100; cur = 0; } else total += h[1]; any = true; continue; }
    const v = knWordValue(tok);
    if (v !== null) { cur += v; any = true; }
  }
  return any ? total + cur : null;
}

const EN_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
function enNumber(words) {
  // "nineteen fifty" = 1950; "two thousand ten" = 2010; "twenty one" = 21
  const toks = words.filter((w) => EN_NUM[w] !== undefined || w === 'thousand' || w === 'hundred');
  if (!toks.length) return null;
  let total = 0; let cur = 0; const parts = [];
  for (const w of toks) {
    if (w === 'thousand') { total += (cur || 1) * 1000; cur = 0; continue; }
    if (w === 'hundred') { cur = (cur || 1) * 100; continue; }
    const v = EN_NUM[w];
    if (cur >= 20 && cur % 10 === 0 && v < 10) cur += v; else if (cur && !total) { parts.push(cur); cur = v; } else cur += v;
  }
  if (parts.length === 1 && parts[0] >= 10 && parts[0] <= 20 && !total) return parts[0] * 100 + cur;
  return total + cur;
}

// Returns ISO yyyy-mm-dd or null. "ಹದಿನೈದು ಆಗಸ್ಟ್ ಸಾವಿರದ ಒಂಬೈನೂರ ಐವತ್ತು",
// "15 ಆಗಸ್ಟ್ 1950", "fifteen august nineteen fifty", "15/08/1950".
export function spokenDate(text) {
  const t = asciiDigits(String(text)).toLowerCase().replace(/[,]/g, ' ').trim();
  const num = t.match(/^(\d{1,2})[/\-. ](\d{1,2})[/\-. ](\d{4})$/);
  if (num) return iso(Number(num[3]), Number(num[2]), Number(num[1]));
  let mi = -1; let mword = '';
  MONTHS.forEach((names, i) => { for (const n of names) if (mi < 0 && t.includes(n)) { mi = i; mword = n; } });
  if (mi < 0) return null;
  const at = t.indexOf(mword);
  const before = t.slice(0, at).trim();
  const after = t.slice(at + mword.length).replace(/^\S*/, '').trim();
  const dayRaw = before.match(/\d+/)?.[0];
  const day = dayRaw ? Number(dayRaw) : (knNumber(before) ?? enNumber(before.split(/\s+/)));
  const yRaw = after.match(/\d{4}/)?.[0];
  const year = yRaw ? Number(yRaw) : (knNumber(after) ?? enNumber(after.split(/\s+/)));
  return iso(year, mi + 1, day);
}
function iso(y, m, d) {
  if (!y || !m || !d || y < 1900 || y > 2100 || m > 12 || d > 31) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
export function showDate(isoDate) { const [y, m, d] = isoDate.split('-'); return `${d}-${m}-${y}`; }

// The check digit that makes a number Verhoeff-valid (for samples and tests).
export function verhoeffDigit(num) {
  for (let d = 0; d <= 9; d += 1) if (verhoeffValid(`${num}${d}`)) return String(d);
  return null;
}
