// The second listening layer: Chrome hears first; for names, numbers,
// IFSC codes and addresses (or when Chrome is unsure or heard nothing) the
// same turn's audio is also transcribed by OpenAI on our server. This
// file decides what to do with the two results. Pure, so it is tested.

import { transliterate, hasIndic, asciiDigits } from '../../extension/lib/formkit.js';
import { spokenDigits, spokenIfsc } from '../profile/voicekit.js';

export const CHECKED_FIELDS = new Set(['name', 'number', 'ifsc', 'address']);

export function shouldCheck({ field, confidence, chromeText }) {
  if (!String(chromeText ?? '').trim()) return true;
  if (CHECKED_FIELDS.has(field)) return true;
  return typeof confidence === 'number' && confidence > 0 && confidence < 0.75;
}

// What a field's answer "means", so different scripts can be compared.
export function normalise(text, field) {
  const t = asciiDigits(String(text ?? '')).trim();
  if (field === 'number') return spokenDigits(t);
  if (field === 'ifsc') return spokenIfsc(t);
  const latin = hasIndic(t) ? transliterate(t) : t;
  return latin.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/(.)\1+/g, '$1').replace(/h/g, '').replace(/\s+/g, ' ').trim();
}

// A transcript made only of the prompt's own hint words was not heard.
export function hintOnly(text, prompt) {
  const words = String(text ?? '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hints = new Set(String(prompt ?? '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter(Boolean));
  return words.every((w) => hints.has(w));
}

// { use, status: 'agree' | 'differ' | 'chrome-only' | 'ears-only', choices }
export function mergeHeard({ chrome, ears, field, prompt = '' }) {
  const c = String(chrome ?? '').trim();
  const e = ears && !hintOnly(ears, prompt) ? String(ears).trim() : '';
  if (!e) return { use: c, status: 'chrome-only', choices: [] };
  if (!c) return { use: e, status: 'ears-only', choices: [] };
  const nc = normalise(c, field);
  const ne = normalise(e, field);
  if (nc && nc === ne) return { use: c, status: 'agree', choices: [] };
  return { use: null, status: 'differ', choices: [c, e] };
}
