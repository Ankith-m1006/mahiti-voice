// Mahiti's service knowledge: "what is this, which department, can I apply
// alone, documents, fee, time limit, official website", for any need a
// person says, in Kannada, Hindi or English.
//
// Sources, in order (each fact carries where it came from):
//   1. knowledge files: rules/services-karnataka.json, plus every JSON in
//      knowledge/ (this repo) and in the workspace knowledge folder;
//   2. the official page, fetched live through Firecrawl (5 s cap, cached);
//   3. the model's own knowledge, always marked "please confirm".
// Works for Karnataka today; the same files-then-page-then-model approach
// works for any state.

import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { rootDir } from './rules.js';

const DIRS = [
  join(rootDir, 'knowledge'),
  join(homedir(), 'ankith-workspace/hacktober-2026/hackathons/india-runs-on-voice-mahiti/knowledge'),
];

// ---------- 1. files ----------
let ENTRIES = null;

function asList(j) {
  if (Array.isArray(j)) return j;
  for (const k of ['services', 'items', 'entries', 'data', 'schemes']) if (Array.isArray(j?.[k])) return j[k];
  return [];
}

export function loadKnowledge() {
  const out = [];
  try {
    for (const s of JSON.parse(readFileSync(join(rootDir, 'rules/services-karnataka.json'), 'utf8')).services) out.push({ ...s, _file: 'rules/services-karnataka.json', _verified: true });
  } catch { /* none */ }
  for (const dir of DIRS) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      try {
        const j = JSON.parse(readFileSync(join(dir, f), 'utf8'));
        if (/village|lgd|gp|panchayat/i.test(f) && !/service/i.test(f)) continue; // village data: see villages.js
        for (const e of asList(j)) if (e && typeof e === 'object') out.push({ ...e, _file: `knowledge/${f}`, _verified: e.verified !== false });
      } catch { /* skip a bad file */ }
    }
  }
  ENTRIES = out;
  return out;
}

const norm = (t) => String(t ?? '').toLowerCase().replace(/[-_.,!?।"“”']/g, ' ').replace(/\s+/g, ' ').trim();

function namesOf(e) {
  const v = [e.id, e.name, e.name_en, e.name_kn, e.name_hi, e.service, e.service_name, e.title, ...(e.keywords ?? []), ...(e.aliases ?? [])];
  return v.filter((x) => typeof x === 'string' && x.trim()).map(norm);
}

export function findKnown(text, entries = ENTRIES ?? loadKnowledge()) {
  const q = norm(text).replace(/ಇ ಖಾತಾ/g, 'ಇ ಖಾತಾ e khata ekhata');
  const qs = ` ${q.replace(/\s/g, ' ')} `;
  let best = null;
  let bestScore = 0;
  for (const e of entries) {
    let score = 0;
    for (const n of namesOf(e)) {
      if (!n || n.length < 3) continue;
      if (qs.includes(` ${n} `) || (n.length >= 5 && q.includes(n))) score = Math.max(score, n.length);
    }
    if (score > bestScore) { best = e; bestScore = score; }
  }
  return best;
}

// ---------- 2. official page ----------
const CACHE_DIR = join(rootDir, '.cache/pages');
const pageCache = new Map();

export async function fetchOfficial(url, { timeoutMs = 5000, fetchImpl = globalThis.fetch } = {}) {
  if (!url || !/^https:\/\/[^ ]+$/.test(url)) return null;
  if (pageCache.has(url)) return pageCache.get(url);
  const file = join(CACHE_DIR, `${Buffer.from(url).toString('base64url').slice(0, 120)}.md`);
  try { const t = readFileSync(file, 'utf8'); pageCache.set(url, t); return t; } catch { /* not cached */ }
  const key = process.env.FIRECRAWL_API_KEY?.trim();
  if (!key) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchImpl('https://api.firecrawl.dev/v2/scrape', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ url, formats: ['markdown'], onlyMainContent: true, timeout: timeoutMs }),
      signal: ctl.signal,
    });
    if (!res.ok) return null;
    const md = String((await res.json())?.data?.markdown ?? '').slice(0, 7000);
    if (md.length < 200) return null;
    pageCache.set(url, md);
    try { mkdirSync(CACHE_DIR, { recursive: true }); writeFileSync(file, md); } catch { /* memory cache only */ }
    return md;
  } catch { return null; } finally { clearTimeout(timer); }
}

// ---------- 3. the model, given what we have ----------
export function langOf(text, fallback = 'kn') {
  if (/[ऀ-ॿ]/.test(text)) return 'hi';
  if (/[ಀ-೿]/.test(text)) return 'kn';
  if (/[a-z]/i.test(text)) return 'en';
  return fallback;
}

export function needPrompt(text, lang, known, page, pageUrl) {
  const L = { kn: 'Kannada', hi: 'Hindi', en: 'English' }[lang];
  return `You help people in Karnataka, India with government services. A person said (speech recognition may mishear words, e.g. "ಈಗ ಅರ್ಥ" for "ಇ-ಖಾತಾ"):
"${text}"

${known ? `VERIFIED FILE ENTRY (trust this first):\n${JSON.stringify(known).slice(0, 5000)}\n` : 'No file entry matched.'}
${page ? `OFFICIAL PAGE TEXT (${pageUrl}):\n${page}\n` : ''}
Reply in JSON only. Write every *_text field in simple ${L}.
{"kind": "service" if they want to apply for / get / change something, "grievance" if something already applied for is stuck, not given, not repaired or not paid,
 "service_en": short English service name, "service_text": service name,
 "department_en": department that handles it, "department_text": same,
 "apply_alone": "yes" if a person can apply online themselves, "no" if only at an operator centre (Grama One / Bapuji Seva Kendra / Karnataka One / cyber centre), "unsure",
 "where_text": where to apply, one line,
 "documents_text": [up to 6 documents],
 "fee_text": fee or "" if unknown, "time_text": time limit (Sakala days) or "" if unknown,
 "url": official website (a karnataka.gov.in / gov.in URL) or "",
 "from": {"department": "file"|"page"|"model", "documents": "file"|"page"|"model", "fee": "file"|"page"|"model", "time": "file"|"page"|"model", "url": "file"|"page"|"model"}}
"from" must say honestly where each fact came from. Hints (general knowledge, still to be confirmed): urban house/site e-Khata = city corporation or municipality revenue section (Bengaluru: BBMP/GBA e-Khata site; other towns: e-Aasthi, https://eaasthi.karnataka.gov.in, Directorate of Municipal Administration); village house e-Swathu = Grama Panchayat, Rural Development and Panchayat Raj dept (https://eswathu.karnataka.gov.in). Gruha Lakshmi = Women and Child Development dept, applied through Seva Sindhu / Grama One / Bapuji Seva Kendra / Karnataka One. Choose the case that fits where they live if known.
Never invent a fee or a number of days: leave it "" if neither the file nor the page says it.`;
}

async function askModel(prompt, { fetchImpl = globalThis.fetch, timeoutMs = 9000 } = {}) {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: process.env.OPENAI_NEED_MODEL || 'gpt-4o', messages: [{ role: 'user', content: prompt }], response_format: { type: 'json_object' }, temperature: 0.1 }),
      signal: ctl.signal,
    });
    if (!res.ok) return null;
    return JSON.parse((await res.json())?.choices?.[0]?.message?.content ?? 'null');
  } catch { return null; } finally { clearTimeout(timer); }
}

const clip = (v, n = 300) => String(v ?? '').trim().slice(0, n);
const okUrl = (u) => (/^https:\/\/[a-z0-9.-]*(gov\.in|nic\.in)(\/[^\s]*)?$/i.test(String(u ?? '').trim()) ? String(u).trim() : '');

// The answer, shaped like a services-karnataka.json entry so the "How do I
// apply" screen can show it; each fact says where it came from.
export function shapeService(j, known, lang, pageUrl) {
  const from = j?.from ?? {};
  // A fact counts as "file" or "page" only if we really had that file or page.
  const origin = (k) => (from[k] === 'file' && known ? 'file' : from[k] === 'page' && pageUrl ? 'page' : 'model');
  const src = (k) => (origin(k) === 'file' ? (known.portal?.source || known.status?.source || known._file) : origin(k) === 'page' ? pageUrl : '');
  const fact = (k, value) => ({ value, value_kn: value, value_hi: value, source: src(k) || null, verified: origin(k) !== 'model' && (origin(k) !== 'file' || known._verified !== false), from: origin(k) });
  const url = okUrl(j?.url) || okUrl(known?.portal?.official_url) || '';
  const docs = Array.isArray(j?.documents_text) ? j.documents_text.slice(0, 6).map((d) => clip(d, 160)).filter(Boolean) : [];
  return {
    id: known?.id || `need_${clip(j?.service_en, 40).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    kind: j?.kind === 'grievance' ? 'grievance' : 'service',
    lang,
    name_en: clip(j?.service_en, 80) || known?.name_en || 'Service',
    name_kn: lang === 'kn' ? clip(j?.service_text, 80) : (known?.name_kn || clip(j?.service_en, 80)),
    name_text: clip(j?.service_text, 80),
    department: { text: clip(j?.department_text, 140), en: clip(j?.department_en, 140), ...fact('department', clip(j?.department_text, 140)) },
    apply_alone: ['yes', 'no'].includes(j?.apply_alone) ? j.apply_alone : 'unsure',
    portal: { ...fact('url', clip(j?.where_text, 200)), where_kn: clip(j?.where_text, 200), official_url: url },
    fee: j?.fee_text ? fact('fee', clip(j.fee_text, 160)) : null,
    time: j?.time_text ? fact('time', clip(j.time_text, 160)) : null,
    documents: { ...fact('documents', docs), value_list: docs },
    sources: [...new Set([known?._file, known?.portal?.source, pageUrl].filter(Boolean))],
    keywords: [],
  };
}

const answerCache = new Map();

export async function answerNeed(text, { lang = null, fetchImpl } = {}) {
  const t = clip(text, 500);
  if (!t) return null;
  const L = lang && ['kn', 'hi', 'en'].includes(lang) ? lang : langOf(t);
  const ck = `${L}|${norm(t)}`;
  if (answerCache.has(ck)) return answerCache.get(ck);
  const known = findKnown(t);
  let pageUrl = known?.portal?.official_url || known?.official_url || known?.url || '';
  let page = pageUrl ? await fetchOfficial(pageUrl, { fetchImpl }) : null;
  let j = await askModel(needPrompt(t, L, known, page, pageUrl), { fetchImpl });
  if (!j) return null;
  // The model named an official site we have not read yet: read it once and
  // ask again, so the facts can come from the page.
  if (!page && okUrl(j.url)) {
    const p2 = await fetchOfficial(okUrl(j.url), { fetchImpl });
    if (p2) {
      pageUrl = okUrl(j.url); page = p2;
      j = (await askModel(needPrompt(t, L, known, page, pageUrl), { fetchImpl })) ?? j;
    }
  }
  const out = shapeService(j, known, L, page ? pageUrl : '');
  answerCache.set(ck, out);
  return out;
}

// "The centre told me X, is it true?"
export async function checkClaim(claim, { lang = null, fetchImpl } = {}) {
  const t = clip(claim, 500);
  if (!t) return null;
  const L = lang ?? langOf(t);
  const known = findKnown(t);
  const pageUrl = known?.portal?.official_url || '';
  const page = pageUrl ? await fetchOfficial(pageUrl, { fetchImpl }) : null;
  const Ln = { kn: 'Kannada', hi: 'Hindi', en: 'English' }[L];
  const j = await askModel(`A person in Karnataka was told this by a cyber centre / Grama One operator and asks if it is true:
"${t}"
${known ? `VERIFIED FILE ENTRY:\n${JSON.stringify(known).slice(0, 4000)}\n` : ''}${page ? `OFFICIAL PAGE (${pageUrl}):\n${page}\n` : ''}
Reply JSON only: {"verdict": "yes"|"no"|"unsure", "answer_text": 1-2 short sentences in simple ${Ln}, "from": "file"|"page"|"model"}
Say "unsure" unless the file or page clearly settles it. Common tricks: charging extra money, asking for OTP, promising new BPL cards.`, { fetchImpl });
  if (!j) return null;
  const from = ['file', 'page'].includes(j.from) ? j.from : 'model';
  return {
    verdict: ['yes', 'no'].includes(j.verdict) && from !== 'model' ? j.verdict : (j.verdict === 'no' && /otp|ಒಟಿಪಿ|ओटीपी/i.test(t) ? 'no' : (['yes', 'no'].includes(j.verdict) ? j.verdict : 'unsure')),
    answer: clip(j.answer_text, 400),
    from,
    source: from === 'file' ? (known?.portal?.source || known?._file) : from === 'page' ? pageUrl : null,
    lang: L,
  };
}

export function prewarmKnowledge() {
  loadKnowledge();
  for (const q of ['ಇ-ಖಾತಾ ಮಾಡಿಸಬೇಕು', 'ಗೃಹಲಕ್ಷ್ಮಿ ಅರ್ಜಿ ಹಾಕಬೇಕು', 'ई-खाता बनवाना है']) answerNeed(q).catch(() => {});
}
