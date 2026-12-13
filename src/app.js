// HTTP app: serves the web page and four small JSON/PDF endpoints.
// Works with no environment variables at all.

import express from 'express';
import { join } from 'node:path';
import { loadRules, sourceList, rootDir } from './rules.js';
import { readFileSync } from 'node:fs';
import { applicationPdf, appealPdf } from './pdf.js';
import { improveDraft, llmEnabled, routeQuestion } from './llm.js';
import { answerNeed, checkClaim, langOf } from './knowledge.js';
import { findVillage } from './villages.js';
import { ackPdf } from './demoAck.js';
import { buildDraft, buildAppeal, renderText, renderAppealText } from '../public/shared/drafter.js';
import { transliterate, hasIndic } from '../extension/lib/formkit.js';
import { recordStat, stats } from './stats.js';
import { verbxEnabled, stt, translate } from './verbx.js';
import { voiceEnabled, speakLine } from './voice.js';
import { readPage } from './pageread.js';
import { earsEnabled, transcribe, earsPrompt } from './ears.js';

function validDraft(d) {
  return d && typeof d === 'object' && Array.isArray(d.langs) && d.langs.length >= 1 && d.langs.length <= 2
    && Array.isArray(d.points) && d.points.length >= 1 && d.points.length <= 20
    && d.office && d.subject && d.applicant;
}

function safeName(s) {
  return String(s || 'rti').replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 40) || 'rti';
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => (req.path === '/api/stt' || req.path === '/api/ears' ? next() : express.json({ limit: '200kb' })(req, res, next)));

  // The extension runs on other sites; only extension pages and our own
  // origin may call the API across origins.
  app.use('/api', (req, res, next) => {
    const origin = req.get('origin') || '';
    if (/^chrome-extension:\/\/[a-p]{32}$/.test(origin) || /^moz-extension:\/\//.test(origin)) {
      res.set('access-control-allow-origin', origin);
      res.set('access-control-allow-headers', 'content-type');
      res.set('access-control-allow-methods', 'GET, POST');
      res.set('vary', 'origin');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  // Names and places in English letters for forms that want them.
  // Without a speech/translation key this is Mahiti's own transliteration;
  // full translation needs a key and otherwise returns the text unchanged.
  // Any need -> service, department, can-apply-alone, documents, fee, days,
  // official site (knowledge files, then the official page, then the model).
  app.post('/api/need', async (req, res) => {
    const text = String(req.body?.text ?? '').slice(0, 500);
    const out = await answerNeed(text, { lang: req.body?.lang || langOf(text), place: String(req.body?.place ?? '').slice(0, 160) });
    if (!out) return res.status(503).json({ error: 'knowledge unavailable' });
    res.json(out);
  });
  // DEMO acknowledgement slip for the demo journey (see demoAck.js).
  app.get('/demo/ack.pdf', async (req, res) => {
    const q = (k) => String(req.query[k] ?? '').slice(0, 120);
    const buf = await ackPdf({ gsc: q('gsc'), name: q('name'), service: q('service') || 'Income Certificate', applied: q('applied'), office: q('office') });
    res.set('content-type', 'application/pdf');
    res.set('content-disposition', `inline; filename="acknowledgement-${q('gsc').replace(/\W/g, '')}.pdf"`);
    res.send(buf);
  });

  // Village -> GP, taluk, district (LGD data; see villages.js).
  app.get('/api/village', (req, res) => {
    const q = String(req.query.q ?? '').slice(0, 120);
    res.json({ matches: findVillage(q, { taluk: String(req.query.taluk ?? '').slice(0, 60), district: String(req.query.district ?? '').slice(0, 60) }), source: 'LGD, 8 Dec 2026 (Ministry of Panchayati Raj, Govt Open Data License)' });
  });

  app.post('/api/claim', async (req, res) => {
    const out = await checkClaim(String(req.body?.text ?? '').slice(0, 500), { lang: req.body?.lang });
    if (!out) return res.status(503).json({ error: 'unavailable' });
    res.json(out);
  });

  // Which department handles what the person said (the model; see llm.js).
  app.post('/api/route', async (req, res) => {
    const text = String(req.body?.text ?? '').slice(0, 600);
    const alts = Array.isArray(req.body?.alts) ? req.body.alts.slice(0, 3).map((a) => String(a).slice(0, 300)) : [];
    const out = await routeQuestion(text, alts);
    if (!out) return res.status(503).json({ error: 'routing unavailable' });
    res.json(out);
  });

  app.post('/api/translate', async (req, res) => {
    const text = String(req.body?.text ?? '').slice(0, 2000);
    const mode = req.body?.mode === 'translate' ? 'translate' : 'translit';
    const to = ['kn', 'hi', 'en'].includes(req.body?.to) ? req.body.to : 'en';
    const from = ['kn', 'hi', 'en'].includes(req.body?.from) ? req.body.from : (hasIndic(text) ? 'kn' : 'en');
    if (mode === 'translit' && to === 'en' && hasIndic(text)) return res.json({ text: transliterate(text), engine: 'mahiti-translit' });
    if (mode === 'translate' && from !== to) {
      const out = await translate(text, from, to);
      if (out) return res.json({ text: out, engine: 'verbx' });
    }
    res.json({ text, engine: 'none' });
  });

  // Speech through VerbX when a key is set. 503 tells the page to use the
  // browser's own voice instead.
  const LANGS = new Set(['kn', 'hi', 'en']);
  app.post('/api/tts', async (req, res) => {
    const text = String(req.body?.text ?? '').trim();
    const lang = LANGS.has(req.body?.lang) ? req.body.lang : 'kn';
    if (!text || text.length > 1200) return res.status(400).json({ error: 'text 1-1200 chars' });
    const out = await speakLine(text, lang);
    if (!out) return res.status(503).json({ error: 'speech unavailable' });
    res.set('content-type', out.type);
    res.set('x-mahiti-voice', out.engine);
    res.set('cache-control', 'private, max-age=3600');
    res.send(out.buf);
  });

  // Second listening layer: this turn's audio only, not stored or logged.
  app.post('/api/ears', express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '3mb' }), async (req, res) => {
    const field = ['name', 'number', 'ifsc', 'address', 'any'].includes(req.query.field) ? req.query.field : 'any';
    const text = await transcribe(req.body, req.get('content-type'), field);
    res.json({ text, prompt: earsPrompt(field) });
  });

  app.post('/api/stt', express.json({ limit: '14mb' }), async (req, res) => {
    const audio = String(req.body?.audio_base64 ?? '');
    const lang = LANGS.has(req.body?.lang) ? req.body.lang : 'kn';
    if (!audio || audio.length > 14 * 1024 * 1024 || !/^[A-Za-z0-9+/=]+$/.test(audio.slice(0, 200))) return res.status(400).json({ error: 'audio_base64 required, under 10 MB' });
    const text = await stt(audio, lang);
    if (text === null) return res.status(503).json({ error: 'speech unavailable' });
    res.json({ text });
  });

  // Anonymous counts for the impact strip. No personal data is accepted.
  app.post('/api/stat', (req, res) => {
    const ok = recordStat(req.body ?? {});
    res.status(ok ? 204 : 400).end();
  });
  app.get('/api/stats', (req, res) => res.json(stats()));

  // Facts for "How do I apply", each with its source and verified flag.
  app.get('/api/services', (req, res) => {
    try { res.json(JSON.parse(readFileSync(join(rootDir, 'rules', 'services-karnataka.json'), 'utf8'))); } catch { res.status(500).json({ error: 'services unavailable' }); }
  });

  // The extension's page guide: visible page text in, grounded schemes out.
  app.post('/api/page-read', async (req, res) => {
    const blocks = req.body?.blocks;
    if (!Array.isArray(blocks) || !blocks.length) return res.status(400).json({ error: 'blocks required' });
    try { res.json(await readPage(blocks)); } catch { res.status(500).json({ error: 'could not read the page' }); }
  });

  // Sakala time limits and compensation, each with its source, for the
  // extension's follow-up ("Mahiti Watch").
  app.get('/api/sakala', (req, res) => res.json(loadRules().sakala));

  // Bank names from the first four letters of an IFSC, offline.
  app.get('/api/ifsc-banks', (req, res) => {
    try { res.json(JSON.parse(readFileSync(join(rootDir, 'rules', 'ifsc-banks.json'), 'utf8'))); } catch { res.status(500).json({ error: 'unavailable' }); }
  });

  // Up to 3 English spellings of a spoken Kannada name (model, if a key is
  // set; the page always adds its own rule-based spellings). 2.5 s cap.
  app.post('/api/name-variants', async (req, res) => {
    const heard = (Array.isArray(req.body?.heard) ? req.body.heard : []).map((h) => String(h).slice(0, 60)).filter(Boolean).slice(0, 4);
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key || !heard.length) return res.json({ candidates: [] });
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500);
    try {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o', temperature: 0, response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: 'A speech recogniser heard a person say their name in Kannada. Give the 3 most likely ways this exact name is written, as JSON {"candidates":[{"kn":"<Kannada script>","en":"<English letters as written on Indian ID cards>"}]}. Only spellings of the same name; no other names.' }, { role: 'user', content: heard.join(' | ') }],
        }),
        signal: ctl.signal,
      });
      const j = await r.json();
      const list = JSON.parse(j?.choices?.[0]?.message?.content ?? '{}').candidates ?? [];
      res.json({ candidates: list.filter((c) => c && /^[A-Za-z .'-]{2,40}$/.test(c.en ?? '') && /[\u0c80-\u0cff]/.test(c.kn ?? '')).slice(0, 3) });
    } catch { res.json({ candidates: [] }); } finally { clearTimeout(timer); }
  });

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, llm: llmEnabled(), speech: voiceEnabled(), ears: earsEnabled() });
  });

  app.get('/api/rules', (req, res) => {
    const rules = loadRules();
    res.json({ rules, sources: sourceList(rules), llm: llmEnabled() });
  });

  // Build a draft from the answers. Same result as the browser's own
  // drafter, plus the optional model rewrite for unmatched requests.
  app.post('/api/draft', async (req, res) => {
    const answers = req.body ?? {};
    if (!answers.question) return res.status(400).json({ error: 'question is required' });
    let draft = buildDraft(answers, loadRules());
    draft = await improveDraft(draft);
    res.json({ draft, text: Object.fromEntries(draft.langs.map((l) => [l, renderText(draft, l)])) });
  });

  // Optional model rewrite of a draft the browser already built.
  app.post('/api/improve', async (req, res) => {
    const draft = req.body?.draft;
    if (!validDraft(draft)) return res.status(400).json({ error: 'invalid draft' });
    res.json({ draft: await improveDraft(draft) });
  });

  app.post('/api/pdf', async (req, res) => {
    const draft = req.body?.draft;
    if (!validDraft(draft)) return res.status(400).json({ error: 'invalid draft' });
    try {
      const buf = await applicationPdf(draft, loadRules());
      res.set('content-type', 'application/pdf');
      res.set('content-disposition', `attachment; filename="RTI-${safeName(draft.caseId)}-${draft.createdOn}.pdf"`);
      res.send(buf);
    } catch (e) {
      res.status(500).json({ error: 'pdf failed' });
    }
  });

  app.post('/api/appeal', async (req, res) => {
    const draft = req.body?.draft;
    if (!validDraft(draft)) return res.status(400).json({ error: 'invalid draft' });
    const appeal = buildAppeal(draft, req.body.filedOn || draft.createdOn);
    if (req.query.format === 'json') {
      return res.json({ appeal, text: Object.fromEntries(draft.langs.map((l) => [l, renderAppealText(appeal, l)])) });
    }
    try {
      const buf = await appealPdf(appeal, loadRules());
      res.set('content-type', 'application/pdf');
      res.set('content-disposition', `attachment; filename="RTI-First-Appeal-${draft.createdOn}.pdf"`);
      res.send(buf);
    } catch (e) {
      res.status(500).json({ error: 'pdf failed' });
    }
  });

  app.use('/extension', express.static(join(rootDir, 'extension')));
  app.use(express.static(join(rootDir, 'public'), { extensions: ['html'] }));
  return app;
}
