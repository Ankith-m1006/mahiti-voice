// Talks to the local Mahiti server for the extension: the anonymous "form
// filled" count, and Mahiti's own voice (the VerbX key stays on the server).
const SERVER = 'http://localhost:3000';

function toBase64(buf) {
  let bin = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === 'stat') {
    fetch(`${SERVER}/api/stat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: msg.body }).catch(() => {});
    return false;
  }
  if (msg?.type === 'health') {
    fetch(`${SERVER}/api/health`).then((r) => r.json()).then(reply, () => reply({ speech: false }));
    return true;
  }
  if (msg?.type === 'sakala') {
    fetch(`${SERVER}/api/sakala`).then((r) => r.json()).then(reply, () => reply(null));
    return true;
  }
  if (msg?.type === 'page-read') {
    fetch(`${SERVER}/api/page-read`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ blocks: msg.blocks }) })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then(reply, () => reply(null));
    return true;
  }
  if (msg?.type === 'tts') {
    fetch(`${SERVER}/api/tts`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: String(msg.text).slice(0, 1200), lang: msg.lang }) })
      .then((r) => (r.ok ? r.arrayBuffer().then((buf) => ({ buf, type: r.headers.get('content-type') || 'audio/mpeg' })) : Promise.reject(new Error(String(r.status)))))
      .then(({ buf, type }) => reply({ b64: toBase64(buf), type }), () => reply({ b64: null }));
    return true;
  }
  return false;
});
