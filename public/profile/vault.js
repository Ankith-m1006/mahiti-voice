// Mahiti Profile vault: a person's details, encrypted on their own device.
// - The key comes from their PIN (PBKDF2-SHA-256, 310,000 rounds, random
//   salt per person) and is never stored; it is dropped on lock.
// - Every record is sealed with AES-GCM and its own random 12-byte IV.
// - One PIN per person, so a shared phone keeps each person separate.
// - Card numbers, CVV, PIN and OTP are refused, never stored.
// Storage is pluggable: IndexedDB in the browser, memory in tests.

const ITER = 310000;
const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const subtle = () => globalThis.crypto.subtle;

export const FIELDS = ['name', 'name_kn', 'father_name', 'dob', 'gender', 'address', 'district', 'taluk', 'aadhaar', 'ration_card', 'caste_certificate', 'income_certificate', 'annual_income', 'bank_account', 'ifsc', 'mobile', 'marks'];
export const SENSITIVE = new Set(['aadhaar', 'bank_account', 'ration_card', 'mobile']);
const FORBIDDEN = /otp|cvv|\bpin\b|password|card_number|debit|credit/i;

function luhn(num) {
  let sum = 0; let alt = false;
  for (let i = num.length - 1; i >= 0; i -= 1) { let d = Number(num[i]); if (alt) { d *= 2; if (d > 9) d -= 9; } sum += d; alt = !alt; }
  return sum % 10 === 0;
}

// Why a value must not be stored, or null if it is fine.
export function refuse(field, value) {
  if (FORBIDDEN.test(field)) return 'never-store';
  const digits = String(value ?? '').replace(/[\s-]/g, '');
  if (/^\d{13,19}$/.test(digits) && luhn(digits) && field !== 'aadhaar') return 'looks-like-card';
  if (field === 'aadhaar' && !/^\d{12}$/.test(digits)) return 'aadhaar-12-digits';
  return null;
}

export function mask(field, value) {
  const v = String(value ?? '');
  const d = v.replace(/\D/g, '');
  if (field === 'aadhaar') return `XXXX XXXX ${d.slice(-4)}`;
  if (field === 'bank_account') return `•••• ${d.slice(-4)}`;
  if (field === 'ration_card') return `•••• ${v.slice(-4)}`;
  if (field === 'mobile') return `••••••${d.slice(-4)}`;
  return v;
}

export function memoryStore() {
  const m = new Map();
  return { get: async (k) => m.get(k) ?? null, set: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); }, keys: async () => [...m.keys()] };
}

export function indexedStore(dbName = 'mahiti-vault') {
  const open = () => new Promise((res, rej) => { const r = indexedDB.open(dbName, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('kv', mode); const out = fn(t.objectStore('kv')); t.oncomplete = () => res(out?.result ?? null); t.onerror = () => rej(t.error); }); };
  return {
    get: (k) => tx('readonly', (s) => s.get(k)),
    set: (k, v) => tx('readwrite', (s) => s.put(v, k)),
    del: (k) => tx('readwrite', (s) => s.delete(k)),
    keys: () => tx('readonly', (s) => s.getAllKeys()),
  };
}

async function deriveKey(pin, salt) {
  const base = await subtle().importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, text) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
  return { iv: b64(iv), ct: b64(ct) };
}
async function open(key, rec) {
  return dec.decode(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, key, unb64(rec.ct)));
}

export function createVault(store = memoryStore(), { lockAfterMs = 5 * 60 * 1000 } = {}) {
  let key = null; let person = null; let timer = null;
  const touch = () => { clearTimeout(timer); if (key && lockAfterMs) timer = setTimeout(() => api.lock(), lockAfterMs); };
  const people = async () => (await store.get('people')) ?? [];
  const api = {
    people,
    isUnlocked: () => Boolean(key),
    person: () => person,
    async create(name, pin) {
      if (!/^\d{4,8}$/.test(String(pin))) throw new Error('pin-4-to-8-digits');
      const list = await people();
      const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
      const k = await deriveKey(pin, salt);
      list.push({ id, label: String(name).slice(0, 40), salt: b64(salt), check: await seal(k, 'mahiti-ok') });
      await store.set('people', list);
      key = k; person = id; touch();
      return id;
    },
    async unlock(id, pin) {
      const p = (await people()).find((x) => x.id === id);
      if (!p) throw new Error('no-person');
      const k = await deriveKey(pin, unb64(p.salt));
      try { if (await open(k, p.check) !== 'mahiti-ok') throw new Error(); } catch { throw new Error('wrong-pin'); }
      key = k; person = id; touch();
      return true;
    },
    lock() { key = null; person = null; clearTimeout(timer); },
    async put(field, value) {
      if (!key) throw new Error('locked');
      const why = refuse(field, value);
      if (why) throw new Error(why);
      touch();
      await store.set(`${person}:${field}`, await seal(key, JSON.stringify(value)));
    },
    async get(field) {
      if (!key) throw new Error('locked');
      touch();
      const rec = await store.get(`${person}:${field}`);
      return rec ? JSON.parse(await open(key, rec)) : null;
    },
    async all() {
      const out = {};
      for (const f of FIELDS) { const v = await api.get(f); if (v !== null) out[f] = v; }
      return out;
    },
    // Forget me: this person's records and PIN entry are deleted.
    async forget(id = person) {
      for (const k of await store.keys()) if (String(k).startsWith(`${id}:`)) await store.del(k);
      await store.set('people', (await people()).filter((p) => p.id !== id));
      if (id === person) api.lock();
    },
  };
  return api;
}
