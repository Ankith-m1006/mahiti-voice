// Mahiti's voice: Sarvam first, VerbX if Sarvam fails, and the browser's
// own voice after that (decided in the page). Cached per line.

import { createHash } from 'node:crypto';
import { sarvamEnabled, sarvamTts } from './sarvam.js';
import { verbxEnabled, tts as verbxTts } from './verbx.js';

const cache = new Map();

export function voiceEnabled() {
  return sarvamEnabled() || verbxEnabled();
}

export async function speakLine(text, lang, opts = {}) {
  const t = String(text ?? '').trim();
  if (!t) return null;
  const key = createHash('sha256').update(`${lang}|${t}`).digest('hex');
  if (cache.has(key)) return cache.get(key);
  // Sarvam twice before VerbX, so one slow reply does not change the voice.
  let out = (await sarvamTts(t, lang, opts)) ?? (await sarvamTts(t, lang, opts));
  if (out) out.engine = 'sarvam';
  if (!out) {
    const mp3 = await verbxTts(t, lang, opts);
    if (mp3) out = { buf: mp3, type: 'audio/mpeg', engine: 'verbx' };
  }
  if (!out) return null;
  if (cache.size > 400) cache.delete(cache.keys().next().value);
  cache.set(key, out);
  return out;
}

export async function prewarmVoice(lines, lang = 'kn', concurrency = 3) {
  if (!voiceEnabled()) return { done: 0 };
  const queue = [...new Set(lines)].filter((t) => t && t.length <= 400);
  const engines = {};
  let done = 0;
  const worker = async () => {
    while (queue.length) {
      const r = await speakLine(queue.shift(), lang);
      if (r) { done += 1; engines[r.engine] = (engines[r.engine] ?? 0) + 1; }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { done, engines };
}
