// Offline data collection (run before the demo, never on stage):
// fetches the OpenCity BBMP work-order datasets through Firecrawl and saves
// the CSV files under data/opencity/ (gitignored), with their source URLs.
//
//   node scripts/fetch-works.mjs
//
// Reads FIRECRAWL_API_KEY from .env. The key is never printed.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnv } from '../src/env.js';

loadEnv();
const KEY = process.env.FIRECRAWL_API_KEY?.trim();
if (!KEY) { console.error('FIRECRAWL_API_KEY is not set in .env'); process.exit(1); }

const DATASETS = [
  'https://data.opencity.in/dataset/bbmp-work-orders-and-payments-2025-26',
  'https://data.opencity.in/dataset/bbmp-work-orders-and-payments-2024-25',
];
const OUT = join(process.cwd(), 'data', 'opencity');
mkdirSync(OUT, { recursive: true });

async function scrape(url, formats) {
  const res = await fetch('https://api.firecrawl.dev/v2/scrape', {
    method: 'POST',
    headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ url, formats }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) throw new Error(`${res.status} ${body.error ?? ''}`.trim());
  return body.data ?? {};
}

const sources = [];
for (const page of DATASETS) {
  console.log(`dataset page: ${page}`);
  let links = [];
  try {
    links = (await scrape(page, ['links'])).links ?? [];
  } catch (e) {
    console.log(`  could not read the page: ${e.message}`);
    continue;
  }
  const files = [...new Set(links.filter((l) => /\.(csv)(\?|$)/i.test(l)))];
  console.log(`  ${files.length} CSV link(s) found`);
  for (const url of files.slice(0, 6)) {
    const name = decodeURIComponent(url.split('/').pop().split('?')[0]).replace(/[^\w.-]+/g, '_').slice(0, 120);
    try {
      // A direct download first (costs nothing); Firecrawl only if refused.
      let text = '';
      const direct = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (Macintosh) MahitiDataFetch/1.0' } });
      if (direct.ok) text = await direct.text();
      else text = (await scrape(url, ['rawHtml'])).rawHtml ?? '';
      if (!text || !text.includes(',')) { console.log(`  skipped (not CSV): ${name}`); continue; }
      writeFileSync(join(OUT, name), text);
      const lines = text.split(/\r?\n/);
      console.log(`  saved ${name}: ${lines.length - 1} rows; columns: ${lines[0].slice(0, 300)}`);
      sources.push({ file: name, url, dataset: page, fetched_on: new Date().toISOString().slice(0, 10) });
    } catch (e) {
      console.log(`  failed ${name}: ${e.message}`);
    }
  }
}
writeFileSync(join(OUT, 'SOURCES.json'), JSON.stringify(sources, null, 2));
console.log(`done: ${sources.length} file(s) in data/opencity/`);
