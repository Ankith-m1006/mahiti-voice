// Sarvam text-to-speech (Bulbul), the first choice for Mahiti's voice when
// SARVAM_API_KEY is set. The key stays on this server. Any failure returns
// null so the caller falls back to VerbX, then the browser.

const BASE = process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai';
const TIMEOUT_MS = 12000;
const LANG = { kn: 'kn-IN', hi: 'hi-IN', en: 'en-IN' };

export function sarvamEnabled() {
  return Boolean(process.env.SARVAM_API_KEY && process.env.SARVAM_API_KEY.trim());
}

function audioType(buf) {
  if (buf.length > 4 && buf.toString('ascii', 0, 4) === 'RIFF') return 'audio/wav';
  if (buf.length > 4 && buf.toString('ascii', 0, 4) === 'OggS') return 'audio/ogg';
  return 'audio/mpeg';
}

// Returns { buf, type } or null.
export async function sarvamTts(text, lang, { fetchImpl = fetch } = {}) {
  if (!sarvamEnabled()) return null;
  const t = String(text ?? '').trim().slice(0, 500);
  if (!t) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(`${BASE}/text-to-speech`, {
      method: 'POST',
      headers: { 'api-subscription-key': process.env.SARVAM_API_KEY.trim(), 'content-type': 'application/json' },
      body: JSON.stringify({
        text: t,
        target_language_code: LANG[lang] ?? 'kn-IN',
        speaker: process.env.SARVAM_SPEAKER || 'kavya',
        model: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
        pace: 0.95,
      }),
      signal: ctl.signal,
    });
    if (!res.ok) {
      // The reason only (never the key), so a bad model or speaker name is easy to fix.
      console.warn(`sarvam tts ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
      return null;
    }
    const j = await res.json();
    const b64 = Array.isArray(j.audios) ? j.audios.join('') : j.audio;
    if (!b64) return null;
    const buf = Buffer.from(b64, 'base64');
    return buf.length ? { buf, type: audioType(buf) } : null;
  } catch (e) {
    console.warn(`sarvam tts failed: ${e?.name ?? 'error'}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
