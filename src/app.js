// HTTP app: serves the web page and four small JSON/PDF endpoints.
// Works with no environment variables at all.

import express from 'express';
import { join } from 'node:path';
import { loadRules, sourceList, rootDir } from './rules.js';
import { applicationPdf, appealPdf } from './pdf.js';
import { improveDraft, llmEnabled } from './llm.js';
import { buildDraft, buildAppeal, renderText, renderAppealText } from '../public/shared/drafter.js';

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
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, llm: llmEnabled() });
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

  app.use(express.static(join(rootDir, 'public'), { extensions: ['html'] }));
  return app;
}
