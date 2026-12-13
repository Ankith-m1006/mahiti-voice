// Reads KEY=value lines from .env into process.env (existing values win).
// Values are never printed.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function loadEnv(file = join(process.cwd(), '.env')) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { return 0; }
  let n = 0;
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (value && process.env[m[1]] === undefined) { process.env[m[1]] = value; n += 1; }
  }
  return n;
}
