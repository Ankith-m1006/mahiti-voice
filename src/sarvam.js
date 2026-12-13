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
        pace: Number(process.env.SARVAM_PACE) || 1.1,
      }),
      signal: ctl.signal,
    });
    if (!res.ok) {
      // The reason only (never the key), so a bad model or speaker name is easy to fix.
      console.warn(`sarvam tts ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
      return null;
    }
    const j = await res.json();
    const parts = (Array.isArray(j.audios) ? j.audios : [j.audio]).filter(Boolean).map((a) => Buffer.from(a, 'base64'));
    if (!parts.length) return null;
    const buf = parts.length === 1 ? parts[0] : joinWav(parts);
    return buf.length ? { buf, type: audioType(buf) } : null;
  } catch (e) {
    console.warn(`sarvam tts failed: ${e?.name ?? 'error'}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Sarvam may return a long text as several WAV files. Gluing them as bytes
// would leave the first header's length, and players stop there (the rest
// of the sentence is lost), so the PCM data is joined under one header.
export function joinWav(parts) {
  const dataOf = (b) => {
    let o = 12;
    while (o + 8 <= b.length) {
      const id = b.toString('ascii', o, o + 4);
      const size = b.readUInt32LE(o + 4);
      if (id === 'data') return { head: b.subarray(0, o), data: b.subarray(o + 8, Math.min(b.length, o + 8 + size)) };
      o += 8 + size + (size % 2);
    }
    return null;
  };
  const pieces = parts.map(dataOf);
  if (pieces.some((p) => !p) || parts.some((b) => b.toString('ascii', 0, 4) !== 'RIFF')) return parts[0];
  const data = Buffer.concat(pieces.map((p) => p.data));
  const head = Buffer.from(pieces[0].head);
  head.writeUInt32LE(head.length + 8 + data.length - 8, 4);
  const dh = Buffer.alloc(8);
  dh.write('data', 0, 'ascii');
  dh.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, dh, data]);
}
