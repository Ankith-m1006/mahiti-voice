// Minimal service worker so PDF Help can be installed and appear in
// "Open with" for PDF files. It does not cache or store any document.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
