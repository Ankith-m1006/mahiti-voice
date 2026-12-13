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
import { rootDir } from './rules.js';

const DIRS = [
  join(rootDir, 'knowledge'),
  ...(process.env.MAHITI_KNOWLEDGE_DIR ? [process.env.MAHITI_KNOWLEDGE_DIR] : []),
];

// ---------- 1. files ----------
let ENTRIES = null;

let SEVA = [];
let FAQ = [];
let SVC_META = {};

function readJson(file) {
  for (const dir of DIRS) { try { return JSON.parse(readFileSync(join(dir, file), 'utf8')); } catch { /* next */ } }
  return null;
}

// A karnataka-services.json entry in the shape the rest of Mahiti uses.
function fromCatalogue(e) {
  const url = e.apply_url || e.official_url || '';
  return {
    ...e,
    portal: { official_url: e.official_url || url, apply_url: url, source: e.sources?.find((x) => x.kind === 'official')?.url || e.sources?.[0]?.url || '' },
    keywords: [...(e.keywords ?? [])],
    _file: 'knowledge/karnataka-services.json',
    _verified: e.confidence === 'verified',
    _catalogue: true,
  };
}

export function loadKnowledge() {
  const out = [];
  const cat = readJson('karnataka-services.json');
  if (cat?.services) { SVC_META = { rules: cat.rules, operator_centres: cat.operator_centres, helplines: cat.helplines }; for (const e of cat.services) out.push(fromCatalogue(e)); }
  try {
    for (const e of JSON.parse(readFileSync(join(rootDir, 'rules/services-karnataka.json'), 'utf8')).services) out.push({ ...e, _file: 'rules/services-karnataka.json', _verified: true });
  } catch { /* none */ }
  SEVA = readJson('seva-sindhu-services-list.json')?.services ?? [];
  FAQ = readJson('karnataka-faq.json')?.items ?? [];
  ENTRIES = out;
  return out;
}

const norm = (t) => String(t ?? '').toLowerCase().replace(/[-_.,!?।"“”']/g, ' ').replace(/\s+/g, ' ').trim();

// Spoken words (Kannada / Hindi / English, as Chrome writes them) -> the
// English words the catalogue uses.
const ALIASES = [
  [/ಇ-?\s?ಖಾತಾ|ಖಾತಾ|ಖಾತೆ|ई-?\s?खाता|खाता|e-?\s?kh?atha?|ekhata|khata/gi, 'khata ekhata eswathu'],
  [/ಇ-?\s?ಸ್ವತ್ತು|ಸ್ವತ್ತು|स्वत्तु|e-?swathu|swathu/gi, 'eswathu swathu form9 form11'],
  [/ಗೃಹ\s?ಲಕ್ಷ್ಮಿ|ಗೃಹಲಕ್ಷ್ಮೀ|गृह\s?लक्ष्मी|gruha\s?lakshmi|griha\s?lakshmi/gi, 'gruha lakshmi'],
  [/ಗೃಹ\s?ಜ್ಯೋತಿ|गृह\s?ज्योति|gruha\s?jyothi/gi, 'gruha jyothi electricity'],
  [/ಯುವ\s?ನಿಧಿ|युव\s?निधि|yuva\s?nidhi/gi, 'yuva nidhi'],
  [/ಪಡಿತರ|ರೇಷನ್|राशन|ration/gi, 'ration card'],
  [/ಬಿಪಿಎಲ್|बीपीएल|bpl/gi, 'bpl ration'],
  [/ಆದಾಯ|आय|income|ಇನ್‌?ಕಮ್|ಇನ್‌?ಕಂ|ಇನ್ಕಮ್|इनकम/gi, 'income certificate'],
  [/ಸರ್ಟಿಫಿಕೇಟ್|ಸರ್ಟಿಫಿಕೆಟ್|ಪ್ರಮಾಣ\s?ಪತ್ರ|सर्टिफिकेट|प्रमाण\s?पत्र/gi, 'certificate'],
  [/ಕ್ಯಾಸ್ಟ್|कास्ट/gi, 'caste certificate'],
  [/ಜಾತಿ|जाति|caste/gi, 'caste certificate'],
  [/ವಾಸಸ್ಥಳ|ನಿವಾಸ|निवास|residence|domicile/gi, 'residence certificate'],
  [/ಪಿಂಚಣಿ|ಪೆನ್ಷನ್|पेंशन|pension/gi, 'pension'],
  [/ವೃದ್ಧಾಪ್ಯ|ವಯಸ್ಸಾದ|वृद्धावस्था|old\s?age/gi, 'old age pension'],
  [/ವಿಧವಾ|ವಿಧವೆ|विधवा|widow/gi, 'widow pension'],
  [/ಅಂಗವಿಕಲ|ವಿಕಲಚೇತನ|विकलांग|दिव्यांग|disab/gi, 'disability pension'],
  [/ಜನನ|जन्म|birth/gi, 'birth certificate'],
  [/ಮರಣ|मृत्यु|death/gi, 'death certificate'],
  [/ಪಹಣಿ|ಆರ್‌?ಟಿಸಿ|ಉತಾರ|पहणी|rtc|pahani/gi, 'rtc pahani land record'],
  [/ಮ್ಯುಟೇಷನ್|ಖಾತೆ\s?ಬದಲಾವಣೆ|ಪೌತಿ|mutation|दाखिल\s?खारिज/gi, 'mutation'],
  [/ಆಧಾರ್|आधार|aadhaa?r/gi, 'aadhaar update'],
  [/ಪ್ಯಾನ್|पैन|\bpan\b/gi, 'pan card'],
  [/ಮತದಾರ|ವೋಟರ್|मतदाता|वोटर|voter/gi, 'voter id'],
  [/ಪಾಸ್‌?ಪೋರ್ಟ್|पासपोर्ट|passport/gi, 'passport'],
  [/ವಿದ್ಯಾರ್ಥಿ\s?ವೇತನ|ಸ್ಕಾಲರ್‌?ಶಿಪ್|छात्रवृत्ति|स्कॉलरशिप|scholarship/gi, 'ssp scholarship'],
  [/ಶಕ್ತಿ|शक्ति|shakti|free\s?bus/gi, 'shakti bus'],
  [/ಕಾರ್ಮಿಕ|ಲೇಬರ್|श्रमिक|मज़दूर|मजदूर|labou?r/gi, 'labour card construction'],
  [/ಆರೋಗ್ಯ|आरोग्य|arogya|ayushman/gi, 'arogya health card'],
  [/ಮಾಹಿತಿ\s?ಹಕ್ಕು|सूचना\s?का\s?अधिकार|\brti\b/gi, 'rti online'],
  [/ವ್ಯಾಪಾರ|ಟ್ರೇಡ್|व्यापार|trade\s?licen/gi, 'trade licence'],
  [/ನೀರಿನ\s?ಸಂಪರ್ಕ|नल\s?कनेक्शन|water\s?connection/gi, 'water connection'],
];
const STOP = new Set(['new', 'online', 'service', 'services', 'the', 'and', 'for', 'of', 'card', 'certificate', 'issue', 'issuance', 'application', 'apply', 'karnataka', 'from', 'with', 'scheme', 'area', 'under', 'only']);

export function queryTokens(text) {
  let extra = '';
  for (const [re, en] of ALIASES) if (re.test(text)) extra += ` ${en}`;
  for (const [re] of ALIASES) re.lastIndex = 0;
  return new Set(norm(`${text} ${extra}`).split(' ').filter((w) => w.length >= 3 && !STOP.has(w)));
}

function entryTokens(e) {
  const v = [e.id?.replace(/_/g, ' '), e.name_en, e.name, e.name_kn, ...(e.keywords ?? [])].filter(Boolean).join(' ');
  return new Set(norm(v).replace(/[():/]/g, ' ').split(' ').filter((w) => w.length >= 3 && !STOP.has(w)));
}

function scoreOf(q, toks) {
  let s = 0;
  for (const w of toks) if (q.has(w)) s += Math.min(w.length, 8);
  return s;
}

// Top catalogue entries for what was said (best first).
export function candidates(text, entries = ENTRIES ?? loadKnowledge(), n = 3) {
  const q = queryTokens(text);
  return entries.map((e) => ({ e, s: scoreOf(q, entryTokens(e)) + (e._catalogue ? 1 : 0) }))
    .filter((x) => x.s >= 4).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.e);
}

export function findKnown(text, entries) {
  return candidates(text, entries, 1)[0] ?? null;
}

export function sevaCandidates(text, n = 5) {
  if (!ENTRIES) loadKnowledge();
  const q = queryTokens(text);
  const kn = norm(text).split(' ').filter((w) => w.length >= 3);
  return SEVA.map((e) => ({ e, s: scoreOf(q, new Set(norm(e.name).split(' ').filter((w) => w.length >= 4 && !STOP.has(w)))) + kn.filter((w) => norm(e.name_kn).includes(w)).length * 3 }))
    .filter((x) => x.s >= 5).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.e);
}

export function faqCandidates(text, n = 3) {
  if (!ENTRIES) loadKnowledge();
  const q = queryTokens(text);
  const kn = norm(text).split(' ').filter((w) => w.length >= 3);
  return FAQ.map((e) => ({ e, s: scoreOf(q, new Set(norm(`${e.q_en} ${e.a_en}`).split(' ').filter((w) => w.length >= 4 && !STOP.has(w)))) + kn.filter((w) => norm(e.q_kn).includes(w)).length * 3 }))
    .filter((x) => x.s >= 4).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.e);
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

const LNAME = { kn: 'Kannada', hi: 'Hindi', en: 'English' };
const slim = (e) => { const { _file, _verified, _catalogue, keywords, common_problems, ...rest } = e; return rest; };

export function needPrompt(text, lang, cands, seva, place, page, pageUrl) {
  const L = LNAME[lang];
  return `You help people in Karnataka, India with government services. A person said (speech recognition may mishear words, e.g. "ಈಗ ಅರ್ಥ" for "ಇ-ಖಾತಾ"):
"${text}"
${place ? `Where they live (from their profile): ${place}\n` : ''}
${cands.length ? `KNOWLEDGE FILE ENTRIES (pick the one that fits, using where they live; each has a confidence):\n${cands.map((e) => JSON.stringify(slim(e))).join('\n').slice(0, 9000)}\n` : 'No knowledge file entry matched.'}
${seva.length ? `SEVA SINDHU SERVICES THAT MAY MATCH (official list; department, apply link, delivery days):\n${seva.map((e) => JSON.stringify(e)).join('\n')}\n` : ''}${page ? `OFFICIAL PAGE TEXT (${pageUrl}):\n${page}\n` : ''}
Reply in JSON only. Write every *_text field in simple ${L} that a villager understands.
{"chosen_id": id of the knowledge entry you used, or "",
 "seva_sindhu_id": the Seva Sindhu service id you used, or null,
 "kind": "service" if they want to apply for / get / change a document, card, licence or scheme benefit, "grievance" if something already applied for is stuck, not given, not repaired or not paid, "information" only if they want records or numbers about government work or spending (how much was spent on a road, how many trees were cut, who approved a work). Questions about a scheme or service for themselves (how much pension they get, am I eligible, which documents) are "service",
 "service_en": short English service name, "service_text": service name,
 "department_en": department that handles it, "department_text": same,
 "apply_alone": "yes" if a person can apply online themselves, "no" if only at an operator centre (Grama One / Bapuji Seva Kendra / Karnataka One / cyber centre), "unsure",
 "where_text": where to apply, one line,
 "documents_text": [up to 6 documents, translated from the entry if there is one],
 "fee_text": fee, or "" if the entry or page does not give it, "time_text": time limit in days, or "",
 "url": official website (gov.in) or "",
 "from": {"department": "file"|"page"|"model", "documents": "file"|"page"|"model", "fee": "file"|"page"|"model", "time": "file"|"page"|"model", "url": "file"|"page"|"model"}}
"from" must say honestly where each fact came from ("file" = the knowledge entry or the Seva Sindhu list). Never invent a fee or a number of days.`;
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
    kind: ['grievance', 'information'].includes(j?.kind) ? j.kind : 'service',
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

// Facts the file gives are used as they are, not as the model retells them.
const DEPT_KN = {
  'Revenue Department': 'ಕಂದಾಯ ಇಲಾಖೆ', 'Revenue Department - Bhoomi': 'ಕಂದಾಯ ಇಲಾಖೆ (ಭೂಮಿ)', 'Revenue Department - Bhoomi / Survey Settlement and Land Records': 'ಕಂದಾಯ ಇಲಾಖೆ (ಭೂಮಿ, ಭೂ ದಾಖಲೆಗಳು)',
  'Directorate of Social Security and Pensions (Revenue)': 'ಸಾಮಾಜಿಕ ಭದ್ರತೆ ಮತ್ತು ಪಿಂಚಣಿ ನಿರ್ದೇಶನಾಲಯ (ಕಂದಾಯ)', 'Food, Civil Supplies and Consumer Affairs': 'ಆಹಾರ, ನಾಗರಿಕ ಸರಬರಾಜು ಮತ್ತು ಗ್ರಾಹಕ ವ್ಯವಹಾರಗಳ ಇಲಾಖೆ',
  'Women and Child Development': 'ಮಹಿಳಾ ಮತ್ತು ಮಕ್ಕಳ ಅಭಿವೃದ್ಧಿ ಇಲಾಖೆ', 'Rural Development and Panchayat Raj Department': 'ಗ್ರಾಮೀಣಾಭಿವೃದ್ಧಿ ಮತ್ತು ಪಂಚಾಯತ್ ರಾಜ್ ಇಲಾಖೆ',
  'Greater Bengaluru Authority (formerly BBMP) - Revenue': 'ಗ್ರೇಟರ್ ಬೆಂಗಳೂರು ಪ್ರಾಧಿಕಾರ (ಹಿಂದಿನ ಬಿಬಿಎಂಪಿ), ಕಂದಾಯ ವಿಭಾಗ', 'Energy Department / ESCOMs (BESCOM etc.)': 'ಇಂಧನ ಇಲಾಖೆ / ವಿದ್ಯುತ್ ಸರಬರಾಜು ಕಂಪನಿಗಳು',
  'Skill Development, Entrepreneurship and Livelihood Department': 'ಕೌಶಲ್ಯಾಭಿವೃದ್ಧಿ, ಉದ್ಯಮಶೀಲತೆ ಮತ್ತು ಜೀವನೋಪಾಯ ಇಲಾಖೆ', 'Transport Department (KSRTC, BMTC, KKRTC, NWKRTC)': 'ಸಾರಿಗೆ ಇಲಾಖೆ (ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ, ಬಿಎಂಟಿಸಿ)',
  'Karnataka Building and Other Construction Workers Welfare Board (Labour Department)': 'ಕರ್ನಾಟಕ ಕಟ್ಟಡ ಕಾರ್ಮಿಕರ ಕಲ್ಯಾಣ ಮಂಡಳಿ (ಕಾರ್ಮಿಕ ಇಲಾಖೆ)',
};

function applyFile(out, known, seva, lang) {
  if (known?._catalogue) {
    // The department exactly as the file names it, the same every time.
    if (out.department && known.department) {
      const name = lang === 'kn' ? (DEPT_KN[known.department] ?? known.department) : known.department;
      out.department.text = name; out.department.value = name; out.department.value_kn = name; out.department.value_hi = name; out.department.en = known.department;
    }
    const w = known.who_can_apply_online;
    out.apply_alone = w === 'operator_only' ? 'no' : w === 'self' || w === 'both' ? 'yes' : out.apply_alone;
    const url = okUrl(known.apply_url) || okUrl(known.official_url);
    if (url) out.portal.official_url = url;
    const src = known.portal?.source || url || null;
    const conf = known._verified;
    for (const k of ['department', 'documents']) if (out[k]) Object.assign(out[k], { from: 'file', source: src, verified: conf });
    if (known.fee == null) out.fee = { value: NOT_FOUND[lang], value_kn: NOT_FOUND[lang], value_hi: NOT_FOUND[lang], from: 'file', verified: false, source: src };
    else if (out.fee) Object.assign(out.fee, { from: 'file', source: src, verified: conf });
    if (known.sakala_days == null) out.time = out.time && out.time.from === 'page' ? out.time : null;
    else if (out.time) Object.assign(out.time, { from: 'file', source: src, verified: conf });
    out.steps = known.steps ?? [];
    out.helpline = known.helpline ?? '';
    out.confidence = known.confidence;
    out.sources = [...new Set([...(known.sources ?? []).map((x) => x.url), ...out.sources])].slice(0, 4);
    out.id = known.id;
  } else if (seva) {
    const url = okUrl(seva.url);
    if (url) out.portal.official_url = url;
    if (out.department) Object.assign(out.department, { from: 'file', source: 'Seva Sindhu', verified: true });
    if (seva.delivery_days) out.time = { value: `${seva.delivery_days} ${DAYS[lang]}`, value_kn: `${seva.delivery_days} ${DAYS[lang]}`, value_hi: `${seva.delivery_days} ${DAYS[lang]}`, from: 'file', source: 'Seva Sindhu', verified: true };
    out.sources = [...new Set(['https://sevasindhu.karnataka.gov.in', ...out.sources])];
    out.id = `seva_${seva.seva_sindhu_id}`;
  }
  return out;
}
const NOT_FOUND = { kn: 'ಶುಲ್ಕ ಸಿಗಲಿಲ್ಲ; ದಯವಿಟ್ಟು ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ', hi: 'शुल्क नहीं मिला; कृपया दफ़्तर में पूछें', en: 'Fee not found; please ask at the office' };
const DAYS = { kn: 'ದಿನಗಳು', hi: 'दिन', en: 'days' };

// The official page is read in the background (never inside a voice turn);
// a later answer for the same service can use it.
function pageNow(url) {
  if (!url) return null;
  if (pageCache.has(url)) return pageCache.get(url);
  fetchOfficial(url).catch(() => {});
  return null;
}

export async function answerNeed(text, { lang = null, place = '', fetchImpl } = {}) {
  const t = clip(text, 500);
  if (!t) return null;
  if (!ENTRIES) loadKnowledge();
  const L = lang && ['kn', 'hi', 'en'].includes(lang) ? lang : langOf(t);
  const ck = `${L}|${norm(place)}|${norm(t)}`;
  if (answerCache.has(ck)) return answerCache.get(ck);
  const cands = candidates(t);
  const seva = cands.length ? sevaCandidates(t, 2) : sevaCandidates(t, 5);
  const url0 = cands[0]?.portal?.official_url || '';
  const page = url0 ? pageNow(url0) : null;
  const j = await askModel(needPrompt(t, L, cands, seva, clip(place, 160), page, url0), { fetchImpl });
  if (!j) return offlineAnswer(t, L, cands[0]);
  // The best file match is used even if the model names none, so the same
  // question always gets the same department and link.
  const known = cands.find((e) => e.id === j.chosen_id) ?? (cands[0] && !seva.some((e) => e.seva_sindhu_id === Number(j.seva_sindhu_id)) ? cands[0] : null);
  const sv = !known ? seva.find((e) => e.seva_sindhu_id === Number(j.seva_sindhu_id)) ?? null : null;
  const out = applyFile(shapeService(j, known, L, page ? url0 : ''), known, sv, L);
  // "How much money?" Amounts (pension, scheme money) are not in the files.
  if (/ಎಷ್ಟು\s*(ಹಣ|ರೂ|ದುಡ್ಡು|ಮೊತ್ತ)|ಹಣ\s*ಎಷ್ಟು|how much (money|is|will)|amount|कितना पैसा|कितने रुपये|कितनी रकम/i.test(t)) out.amountUnknown = true;
  if (known && known.confidence !== 'verified') out.confirmAll = true;
  if (out.portal?.official_url && !known) pageNow(out.portal.official_url);
  answerCache.set(ck, out);
  return out;
}

// No model: answer from the file alone (English facts), never hang.
function offlineAnswer(text, lang, known) {
  if (!known) return null;
  const docs = (known.documents?.value ?? known.documents ?? []);
  const list = Array.isArray(docs) ? docs : [];
  const j = { kind: 'service', service_en: known.name_en, service_text: lang === 'kn' ? known.name_kn || known.name_en : known.name_en, department_en: known.department || '', department_text: known.department || '', apply_alone: 'unsure', where_text: '', documents_text: list.slice(0, 6), url: known.official_url || known.portal?.official_url || '', from: { department: 'file', documents: 'file', url: 'file' } };
  const out = applyFile(shapeService(j, known, lang, ''), known, null, lang);
  out.offline = true;
  return out;
}

// "The centre told me X, is it true?"
export async function checkClaim(claim, { lang = null, fetchImpl } = {}) {
  const t = clip(claim, 500);
  if (!t) return null;
  const L = lang ?? langOf(t);
  if (!ENTRIES) loadKnowledge();
  const faqs = faqCandidates(t);
  const known = findKnown(t);
  const Ln = LNAME[L];
  const j = await askModel(`A person in Karnataka was told this by a cyber centre / Grama One operator and asks if it is true:
"${t}"
${faqs.length ? `SOURCED FAQ ITEMS (each has a confidence and sources):\n${faqs.map((e) => JSON.stringify(e)).join('\n').slice(0, 6000)}\n` : ''}${known ? `SERVICE FILE ENTRY:\n${JSON.stringify(slim(known)).slice(0, 3000)}\n` : ''}
Reply JSON only: {"verdict": "yes"|"no"|"unsure", "answer_text": 1-2 short sentences in simple ${Ln}, "faq_id": the FAQ id used or "", "from": "file"|"model"}
Say "unsure" unless an item clearly settles it. Never tell anyone to share an OTP, PIN or CVV.`, { fetchImpl });
  const faq = faqs.find((e) => e.id === j?.faq_id) ?? null;
  const otp = /otp|ಒಟಿಪಿ|ओटीपी|pin|cvv/i.test(t);
  if (!j) {
    if (faqs[0]) return { verdict: 'unsure', answer: faqs[0][`a_${L}`] || faqs[0].a_en, from: 'file', source: faqs[0].sources?.[0]?.url ?? 'knowledge/karnataka-faq.json', confidence: faqs[0].confidence, lang: L, offline: true };
    return null;
  }
  const from = faq ? 'file' : 'model';
  let verdict = ['yes', 'no', 'unsure'].includes(j.verdict) ? j.verdict : 'unsure';
  if (from === 'model' && verdict !== 'unsure' && !otp) verdict = 'unsure';
  return {
    verdict,
    answer: clip(j.answer_text, 400),
    from,
    confidence: faq?.confidence ?? null,
    source: faq ? (faq.sources?.[0]?.url ?? faq.sources?.[0] ?? 'knowledge/karnataka-faq.json') : null,
    lang: L,
  };
}

export function prewarmKnowledge() {
  loadKnowledge();
  for (const e of ENTRIES.filter((x) => x._catalogue)) if (e.official_url) pageNow(e.official_url);
  for (const q of ['ಇ-ಖಾತಾ ಮಾಡಿಸಬೇಕು', 'ಗೃಹಲಕ್ಷ್ಮಿ ಅರ್ಜಿ ಹಾಕಬೇಕು', 'ई-खाता बनवाना है']) answerNeed(q).catch(() => {});
}
