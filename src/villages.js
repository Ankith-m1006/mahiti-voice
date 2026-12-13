// Village lookup: a spoken village name -> its Gram Panchayat, taluk and
// district, from the Local Government Directory (LGD) snapshot of 8 Dec 2026
// (knowledge/karnataka-villages.json.gz, 30,775 villages; Govt Open Data
// License, Ministry of Panchayati Raj). Kannada names are mostly missing in
// LGD, so a Kannada name is turned into English letters and matched by sound.

import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { rootDir } from './rules.js';
import { transliterate, hasIndic } from '../extension/lib/formkit.js';

let ROWS = null;
let TALUKS = new Set();

export function loadVillages() {
  if (ROWS) return ROWS;
  try {
    ROWS = JSON.parse(gunzipSync(readFileSync(join(rootDir, 'knowledge/karnataka-villages.json.gz'))).toString('utf8'));
  } catch { ROWS = []; }
  for (const r of ROWS) r._k = soundKey(r.village);
  TALUKS = new Set(ROWS.flatMap((r) => [soundKey(r.taluk), soundKey(r.district)]));
  return ROWS;
}

// Spelling-insensitive key: "Hosahalli", "Hosahally", "Hoshalli" -> same-ish.
export function soundKey(name) {
  return String(name ?? '').toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z]/g, '')
    .replace(/aa+/g, 'a').replace(/ee+|ii+/g, 'i').replace(/oo+|uu+/g, 'u')
    .replace(/th/g, 't').replace(/dh/g, 'd').replace(/bh/g, 'b').replace(/ph/g, 'p').replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/ch/g, 'c').replace(/jh/g, 'j')
    .replace(/sh/g, 's').replace(/w/g, 'v').replace(/z/g, 'j').replace(/y$/g, 'i').replace(/ll/g, 'l').replace(/([a-z])\1+/g, '$1')
    .replace(/a(?=[^aeiou]|$)/g, (m, i, str) => (i === str.length - 1 ? '' : 'a'));
}

function lev(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    const cur = [i];
    for (let j = 1; j <= n; j += 1) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

const PLACE_WORDS = /ಗ್ರಾಮ|ನಮ್ಮ\s?ಊರು|ತಾಲ್ಲೂಕು|ತಾಲೂಕು|ಜಿಲ್ಲೆ|ಗ್ರಾಮ\s?ಪಂಚಾಯಿತಿ|village|taluk|district|गाँव|गांव|तालुका|जिला/gi;

// Top matches for what was said. `near` (district or taluk names, e.g. from
// the profile or from the same sentence) lifts the villages there.
export function findVillage(said, { taluk = '', district = '', limit = 3 } = {}) {
  const rows = loadVillages();
  if (!rows.length || !said) return [];
  const text = String(said).replace(PLACE_WORDS, ' ');
  const latin = hasIndic(text) ? transliterate(text) : text;
  const words = latin.split(/[\s,.;]+/).filter((w) => w.length >= 3);
  if (!words.length) return [];
  // They named a taluk or district, not a village: nothing to look up.
  if (TALUKS.has(soundKey(words[0]))) return [];
  const keyOf = (x) => soundKey(hasIndic(x) ? transliterate(x) : x);
  const ctx = words.slice(1).map((w) => soundKey(w)).filter((w) => w.length >= 3);
  const tCtx = [...ctx, ...(taluk ? [keyOf(taluk)] : [])];
  const dCtx = [...ctx, ...(district ? [keyOf(district)] : [])];
  // The first word is usually the village; also try the first two words joined.
  const keys = [...new Set([soundKey(words[0]), words[1] ? soundKey(words[0] + words[1]) : null].filter((k) => k && k.length >= 3))];
  if (!keys.length) return [];
  const scored = [];
  for (const r of rows) {
    if (!r.gp) continue;
    let best = 99;
    for (const k of keys) {
      if (Math.abs(r._k.length - k.length) > 3) continue;
      best = Math.min(best, lev(r._k, k));
    }
    if (best > Math.max(1, Math.floor(keys[0].length / 4))) continue;
    const dk = soundKey(r.district);
    const tk = soundKey(r.taluk);
    const bonus = tCtx.some((w) => w === tk || lev(w, tk) <= 1) ? 3 : 0;
    const bonus2 = dCtx.some((w) => w === dk || lev(w, dk) <= 1) ? 2 : 0;
    scored.push({ r, s: best * 2 - bonus - bonus2 - (r.status === 'Un-Inhabitant' ? -2 : 0) });
  }
  scored.sort((a, b) => a.s - b.s);
  return scored.slice(0, limit).map(({ r }) => ({ village: r.village, village_kn: r.village_kn ?? null, gp: r.gp, gp_code: r.gp_code, taluk: r.taluk, district: r.district, lgd_code: r.lgd_code }));
}
