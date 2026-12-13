// Loads the legal rules files. These JSON files are the only place legal
// facts (fees, deadlines, exemptions, forms) live. Each fact carries its
// source URL and whether it was verified against an official source.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = {
  central: 'rules/central-rti.json',
  karnataka: 'rules/karnataka-rti.json',
  authorities: 'rules/authorities-karnataka.json',
  sakala: 'rules/sakala.json',
};

let cache = null;

export function loadRules({ fresh = false } = {}) {
  if (cache && !fresh) return cache;
  const out = {};
  for (const [key, rel] of Object.entries(FILES)) {
    out[key] = JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
  }
  cache = out;
  return out;
}

// A short list of every fact with its source, for the "Legal sources" panel.
export function sourceList(rules) {
  const list = [];
  for (const [file, doc] of Object.entries(rules)) {
    for (const [id, f] of Object.entries(doc.facts ?? {})) {
      list.push({ file, id, text: f.text_en, law: f.law, url: f.source_url, verified: !!f.verified });
    }
  }
  return list;
}

export const rootDir = ROOT;
