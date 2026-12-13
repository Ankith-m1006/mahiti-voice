// Reads a government page for the extension's guide: what the portal is,
// which schemes it lists, who can apply, deadlines and documents. Only the
// page's visible text comes in (never what a person typed). A model may
// read it, but every fact it returns is checked against the exact page
// line it cites; anything not on the page is dropped. Without a key, a
// plain reader handles well-structured pages.

import { groundRead, readSchemesPlain, parseRules, onPage } from '../extension/lib/formkit.js';

const MAX_BLOCKS = 220;
const MAX_CHARS = 16000;

export function cleanBlocks(input) {
  const out = [];
  let chars = 0;
  for (const b of Array.isArray(input) ? input : []) {
    if (!b || typeof b.id !== 'string' || !/^b\d{1,4}$/.test(b.id)) continue;
    const text = String(b.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!text) continue;
    chars += text.length;
    if (chars > MAX_CHARS || out.length >= MAX_BLOCKS) break;
    out.push({ id: b.id, tag: String(b.tag ?? 'p').toLowerCase().slice(0, 8), text });
  }
  return out;
}

const PROMPT = `You read a government web page for a citizen who speaks Kannada.
The page is given as numbered text blocks. Return JSON only, in this shape:
{"portal": {"name": "", "name_kn": "", "source": ["b1"]},
 "schemes": [{"name": "", "name_kn": "", "who": "", "who_kn": "", "deadline": "", "amount": "",
              "documents": [""], "documents_kn": [""], "source": ["b2", "b3"]}]}
Rules:
- name, who, deadline, amount and each document must be copied word for word from the blocks.
- source lists the ids of every block those words come from.
- Never add a scheme, date, amount or document that is not on the page. Use "" when missing.
- The *_kn fields are plain, polite Kannada for a first-time user; keep scheme names recognisable.
- At most 6 schemes.`;

async function modelRead(blocks, { fetchImpl = fetch } = {}) {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o',
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: blocks.map((b) => `[${b.id}] ${b.text}`).join('\n') }],
      }),
      signal: ctl.signal,
    });
    if (!res.ok) return null;
    const j = await res.json();
    return JSON.parse(j?.choices?.[0]?.message?.content ?? 'null');
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Keep the Kannada lines that belong to facts that survived grounding.
function withKannada(grounded, raw) {
  const byName = new Map((raw?.schemes ?? []).map((s) => [String(s.name ?? '').trim(), s]));
  for (const s of grounded.schemes) {
    const r = byName.get(s.name) ?? {};
    s.who_kn = s.who && typeof r.who_kn === 'string' ? r.who_kn.slice(0, 400) : null;
    const docsKn = Array.isArray(r.documents_kn) ? r.documents_kn : [];
    const docsEn = Array.isArray(r.documents) ? r.documents.map((d) => String(d).trim()) : [];
    s.documents_kn = s.documents.map((d) => { const i = docsEn.indexOf(d); return i >= 0 && typeof docsKn[i] === 'string' ? docsKn[i].slice(0, 120) : null; });
  }
  return grounded;
}

export async function readPage(inputBlocks, opts = {}) {
  const blocks = cleanBlocks(inputBlocks);
  const plain = readSchemesPlain(blocks);
  let result = { ...plain, engine: 'plain' };
  const raw = await modelRead(blocks, opts);
  if (raw) {
    const grounded = withKannada(groundRead(raw, blocks), raw);
    if (grounded.schemes.length >= plain.schemes.length && grounded.schemes.length) {
      // Fill a dropped field from the plain reading of the same scheme.
      for (const s of grounded.schemes) {
        const p = plain.schemes.find((x) => x.name === s.name);
        if (!p) continue;
        for (const k of ['who', 'deadline', 'amount']) if (!s[k] && p[k]) s[k] = p[k];
        if (!s.documents.length && p.documents.length) s.documents = p.documents;
      }
      result = { ...grounded, engine: 'model+grounded' };
    }
  }
  // Rules come from the whole page line the "who can apply" words sit in,
  // so a shortened copy cannot drop a condition ("not eligible if ... pays
  // income tax").
  const byId = new Map(blocks.map((b) => [b.id, b.text]));
  result.schemes = result.schemes.map((s) => {
    const full = s.who ? s.source.map((id) => byId.get(id)).filter((t) => t && onPage(s.who, t)) : [];
    const who = full.length ? full.join(' ').replace(/^(who can apply|eligibility)\s*[:\-]\s*/i, '') : s.who;
    return { ...s, who, rules: parseRules(who) };
  });
  return result;
}
