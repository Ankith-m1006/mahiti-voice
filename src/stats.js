// Counts for the impact strip: how many drafts were made, how many forms
// the extension filled, which languages were used, and how long a draft
// took. Only these numbers are kept: no text, no names, no IP addresses.
// They live in memory and, when the folder is writable, in data/stats.json.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rootDir } from './rules.js';

const FILE = process.env.MAHITI_STATS_FILE || join(rootDir, 'data', 'stats.json');
const EVENTS = new Set(['draft_made', 'form_filled']);
const LANGS = new Set(['kn', 'hi', 'en']);

let state = null;

function load() {
  if (state) return state;
  try { state = JSON.parse(readFileSync(FILE, 'utf8')); } catch { state = null; }
  if (!state || typeof state !== 'object') state = { drafts: 0, forms: 0, fields: 0, langs: {}, seconds: [] };
  return state;
}

function save() {
  try { mkdirSync(join(FILE, '..'), { recursive: true }); writeFileSync(FILE, JSON.stringify(state)); } catch { /* read-only: memory only */ }
}

export function recordStat(body) {
  const s = load();
  if (!EVENTS.has(body.event)) return false;
  if (body.event === 'draft_made') {
    s.drafts += 1;
    if (LANGS.has(body.lang)) s.langs[body.lang] = (s.langs[body.lang] ?? 0) + 1;
    const sec = Number(body.seconds);
    if (Number.isFinite(sec) && sec > 0 && sec < 3600) s.seconds = [...s.seconds, Math.round(sec)].slice(-500);
  } else {
    s.forms += 1;
    const n = Number(body.fields);
    if (Number.isInteger(n) && n > 0 && n < 200) s.fields += n;
  }
  save();
  return true;
}

export function stats() {
  const s = load();
  const sorted = [...s.seconds].sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
  return { drafts: s.drafts, forms: s.forms, fields: s.fields, langs: s.langs, medianSeconds: median };
}

export function resetStats() {
  state = { drafts: 0, forms: 0, fields: 0, langs: {}, seconds: [] };
}
