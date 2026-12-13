// Second listening layer on the server: one turn's audio -> gpt-4o-transcribe.
// The audio is used for this one request only: never written to disk,
// never logged. A 2.5 s cap; on any error or timeout the page simply
// keeps Chrome's result.

const HINTS = {
  name: 'A person saying their own name in Kannada.',
  number: 'Digits spoken in Kannada or English. Write the digits as numerals.',
  ifsc: 'A bank IFSC code spelled letter by letter: 4 letters, zero, 6 letters or digits.',
  address: 'An address in Karnataka: house, street, village or ward, taluk, district.',
  any: 'A short answer in Kannada.',
};

export function earsEnabled() {
  return Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim());
}

export function earsPrompt(field) {
  return `${HINTS[field] ?? HINTS.any} Kannada words in Kannada script; English words like number, address, OK in Latin letters. Transcribe only words actually heard.`;
}

export async function transcribe(buf, mime, field, { fetchImpl = fetch, timeoutMs = 2500 } = {}) {
  if (!earsEnabled() || !buf?.length) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const form = new FormData();
    const ext = /ogg/.test(mime) ? 'ogg' : /wav/.test(mime) ? 'wav' : 'webm';
    form.append('file', new Blob([buf], { type: mime || 'audio/webm' }), `turn.${ext}`);
    form.append('model', process.env.OPENAI_TRANSCRIBE_MODEL || 'gpt-4o-transcribe');
    form.append('language', 'kn');
    form.append('prompt', earsPrompt(field));
    form.append('response_format', 'json');
    const res = await fetchImpl('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY.trim()}` }, body: form, signal: ctl.signal,
    });
    if (!res.ok) return null;
    const j = await res.json();
    return typeof j.text === 'string' ? j.text.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
