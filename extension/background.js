// Forwards the anonymous "form filled" count to the local Mahiti server.
// Nothing else leaves the browser.
const SERVER = 'http://localhost:3000';

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== 'stat') return;
  fetch(`${SERVER}/api/stat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: msg.body }).catch(() => {});
});
