// VerbX speech and translation (https://api.verbxeco.com), used only when
// VERBX_API_KEY is set. The key stays on this server: it is never logged,
// never sent to the browser, never committed. Any failure returns null so
// the caller falls back to the browser's own voice.

import { randomUUID, createHash } from 'node:crypto';

const BASE = process.env.VERBX_BASE_URL || 'https://api.verbxeco.com';
const TIMEOUT_MS = 15000;

export function verbxEnabled() {
  return Boolean(process.env.VERBX_API_KEY && process.env.VERBX_API_KEY.trim());
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One call with up to 3 retries on 429/503, reusing the Idempotency-Key so
// a retried call is charged once. Returns the Response, or null.
async function call(path, { method = 'POST', body, fetchImpl = fetch } = {}) {
  if (!verbxEnabled()) return null;
  const key = randomUUID();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const res = await fetchImpl(`${BASE}${path}`, {
        method,
        headers: {
          'x-api-key': process.env.VERBX_API_KEY.trim(),
          'X-VerbX-Shell': 'saas',
          'content-type': 'application/json',
          'Idempotency-Key': key,
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: ctl.signal,
      });
      if ((res.status === 429 || res.status === 503) && attempt < 3) {
        const wait = Number(res.headers.get('retry-after'));
        await sleep(Number.isFinite(wait) && wait > 0 ? Math.min(wait, 5) * 1000 : 800 * (attempt + 1));
        continue;
      }
      return res.ok ? res : null; // 402 (wallet empty) and other errors: fall back
    } catch {
      if (attempt >= 3) return null;
      await sleep(400);
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

const LANG = { kn: 'kn', hi: 'hi', en: 'en' };

export async function stt(audioBase64, lang, opts = {}) {
  const res = await call('/v1/stt', { body: { audio_base64: audioBase64, language: LANG[lang] }, ...opts });
  if (!res) return null;
  try { const j = await res.json(); return typeof j.text === 'string' ? j.text.trim() : null; } catch { return null; }
}

// Spoken replies are short; cache them so a repeated line costs nothing.
const ttsCache = new Map();
export async function tts(text, lang, opts = {}) {
  const t = String(text ?? '').slice(0, 1200);
  if (!t) return null;
  const voice = process.env.VERBX_VOICE_ID || undefined;
  const h = createHash('sha256').update(`${lang}|${voice ?? ''}|${t}`).digest('hex');
  if (ttsCache.has(h)) return ttsCache.get(h);
  const res = await call('/v1/tts', { body: { text: t, options: { language: LANG[lang] ?? 'kn', format: 'mp3', ...(voice ? { voice_id: voice } : {}) } }, ...opts });
  if (!res) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) return null;
  if (ttsCache.size > 300) ttsCache.delete(ttsCache.keys().next().value);
  ttsCache.set(h, buf);
  return buf;
}

export async function translate(text, from, to, opts = {}) {
  const res = await call('/v1/translate', { body: { text: String(text).slice(0, 2000), source_lang: from, target_lang: to }, ...opts });
  if (!res) return null;
  try { const j = await res.json(); return typeof j.text === 'string' ? j.text : null; } catch { return null; }
}

// Make the audio for fixed lines ahead of time (cached in memory), so the
// questions Mahiti always asks play at once. A few at a time; failures are
// simply skipped.
export async function prewarm(lines, lang = 'kn', concurrency = 3) {
  if (!verbxEnabled()) return 0;
  const queue = [...new Set(lines)].filter((t) => t && t.length <= 400);
  let done = 0;
  const worker = async () => {
    while (queue.length) {
      const t = queue.shift();
      if (await tts(t, lang)) done += 1;
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return done;
}
