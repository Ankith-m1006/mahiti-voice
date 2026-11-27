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
  return m.includes(k);
}

export function containsAny(text, keywords) {
  const m = matchForm(text);
  return keywords.some((kw) => hasKeyword(m, kw));
}

export const COMMANDS = {
  yes: ['yes', 'yeah', 'yep', 'correct', 'right', 'haan', 'han', 'haudu', 'howdu', 'sari', 'ಹೌದು', 'ಹೌದ', 'ಹೂಂ', 'ಹೂ', 'ಸರಿ', 'ಹಾ', 'ಯೆಸ್', 'हाँ', 'हां', 'जी', 'सही', 'ठीक', 'यस'],
  no: ['no', 'nope', 'wrong', 'illa', 'beda', 'ಇಲ್ಲ', 'ಬೇಡ', 'ನೋ', 'ತಪ್ಪು', 'नहीं', 'नही', 'ना', 'गलत', 'ग़लत', 'नो'],
  ok: ['ok', 'okay', 'fine', 'good', 'next', 'keep', 'sari', 'aytu', 'ಸರಿ', 'ಓಕೆ', 'ಹೌದು', 'ಮುಂದೆ', 'ಆಯ್ತು', 'ಆಯಿತು', 'ಮುಂದಿನದು', 'ठीक', 'सही', 'आगे', 'ओके', 'हाँ', 'हां', 'अगला'],
  change: ['change', 'edit', 'modify', 'rewrite', 'badalisi', 'ಬದಲಿಸಿ', 'ಬದಲಾಯಿಸಿ', 'ಬದಲಿಸು', 'ಬದಲಾಯಿಸು', 'ಬದಲು', 'ಚೇಂಜ್', 'बदल', 'बदलो', 'बदलें', 'चेंज'],
  remove: ['remove', 'delete', 'drop', 'tegedu', 'ತೆಗೆ', 'ತೆಗೆದು', 'ಬೇಡ', 'ರಿಮೂವ್', 'ಡಿಲೀಟ್', 'हटा', 'हटाओ', 'हटाएं', 'निकालो', 'रिमूव', 'डिलीट'],
  done: ['done', 'finish', 'finished', 'complete', 'mugiyitu', 'ಮುಗಿಯಿತು', 'ಮುಗೀತು', 'ಮುಗಿತು', 'ಮುಗಿದಿದೆ', 'ಸಾಕು', 'ಡನ್', 'हो गया', 'होगया', 'बस', 'ख़त्म', 'खत्म', 'डन'],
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

export const PLACE_HINTS = {
  urban: ['ward', 'bbmp', 'gba', 'corporation', 'bengaluru', 'bangalore', 'ವಾರ್ಡ್', 'ಬೆಂಗಳೂರು', 'ಪಾಲಿಕೆ', 'ನಗರಸಭೆ', 'ಪುರಸಭೆ', 'वार्ड', 'बेंगलुरु', 'बैंगलोर', 'नगर निगम'],
  rural: ['village', 'gram', 'grama', 'panchayat', 'halli', 'ಗ್ರಾಮ', 'ಹಳ್ಳಿ', 'ಪಂಚಾಯಿತಿ', 'ಪಂಚಾಯತ್', 'ಊರು', 'गाँव', 'गांव', 'ग्राम', 'पंचायत'],
};

// Bengaluru wards go to the city; villages to the gram panchayat.
// Returns 'urban', 'rural' or null (ask the user).
export function placeKind(place) {
  const m = matchForm(place);
  const urban = PLACE_HINTS.urban.some((k) => hasKeyword(m, k));
  const rural = PLACE_HINTS.rural.some((k) => hasKeyword(m, k)) || /halli\b|ಹಳ್ಳಿ/.test(m);
  if (urban && !rural) return 'urban';
  if (rural && !urban) return 'rural';
  return null;
}

export function wordCount(text) {
  const m = matchForm(text);
  return m ? m.split(' ').length : 0;
}
