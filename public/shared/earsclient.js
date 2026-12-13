// Browser side of the second listening layer. Records the same turn the
// browser recogniser hears (echo cancellation and noise suppression on)
// and, only when it helps, sends that one clip to /api/ears. Off with
// ?ears=chrome, or when the server has no key. A 2.5 s cap; any failure
// means "use what Chrome heard".

let enabled = null;
export async function earsOn() {
  if (enabled !== null) return enabled;
  if (new URLSearchParams(location.search).get('ears') === 'chrome') return (enabled = false);
  try { enabled = Boolean((await (await fetch('/api/health')).json()).ears); } catch { enabled = false; }
  return enabled;
}

export async function startClip() {
  if (window.__fakeEarsClip) return { stop: async () => new Blob(['test'], { type: 'audio/webm' }) };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.start();
    return {
      stop: () => new Promise((resolve) => {
        const done = () => { stream.getTracks().forEach((t) => t.stop()); resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType || 'audio/webm' }) : null); };
        if (rec.state === 'inactive') return done();
        rec.onstop = done;
        rec.stop();
      }),
    };
  } catch { return null; }
}

export async function askEars(blob, field) {
  if (!blob) return null;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 2700);
  try {
    const r = await fetch(`/api/ears?field=${encodeURIComponent(field)}`, { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob, signal: ctl.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
}
