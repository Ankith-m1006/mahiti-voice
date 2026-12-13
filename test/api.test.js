import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { parseLlmJson, improveDraft, buildPrompt } from '../src/llm.js';
import { buildDraft } from '../public/shared/drafter.js';
import { loadRules } from '../src/rules.js';

delete process.env.GEMINI_API_KEY;
delete process.env.OPENAI_API_KEY;
delete process.env.VERBX_API_KEY;
process.env.MAHITI_STATS_FILE = '/nonexistent-dir/stats.json';

async function withServer(fn) {
  const server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.close(); }
}

test('with no keys: page, health, rules, draft, pdf and appeal all work', async () => {
  await withServer(async (base) => {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Mahiti Voice/);

    const health = await (await fetch(`${base}/api/health`)).json();
    assert.deepEqual(health, { ok: true, llm: false, speech: false, ears: false });

    const r = await (await fetch(`${base}/api/rules`)).json();
    assert.ok(r.sources.length > 20);

    const answers = { lang: 'kn', question: 'ನನ್ನ ಪಡಿತರ ಚೀಟಿ ಇನ್ನೂ ಬಂದಿಲ್ಲ', place: 'ಮಾಗಡಿ ತಾಲ್ಲೂಕು', period: 'ಜನವರಿ 2026 ರಿಂದ', name: 'ಗೀತಾ', address: 'ಮಾಗಡಿ', bpl: true };
    const dr = await (await fetch(`${base}/api/draft`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(answers) })).json();
    assert.equal(dr.draft.caseId, 'ration_card');
    assert.match(dr.text.kn, /ಪ್ರಕರಣ 7\(5\)/);

    const pdf = await fetch(`${base}/api/pdf`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ draft: dr.draft }) });
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');

    const ap = await (await fetch(`${base}/api/appeal?format=json`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ draft: dr.draft, filedOn: '2026-10-01' }) })).json();
    assert.equal(ap.appeal.replyDue, '2026-10-31');
    assert.equal(ap.appeal.appealBy, '2026-11-30');
  });
});

test('bad input is rejected', async () => {
  await withServer(async (base) => {
    const a = await fetch(`${base}/api/pdf`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"draft":{"points":[]}}' });
    assert.equal(a.status, 400);
    const b = await fetch(`${base}/api/draft`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(b.status, 400);
  });
});

test('optional model: off without a key, used with a key, ignored when it misbehaves', async () => {
  const rules = loadRules();
  const draft = buildDraft({ lang: 'kn', question: 'ಕೆರೆ ಬಳಿ ಎಷ್ಟು ಮರ ಕಡಿದರು', officeText: 'ಅರಣ್ಯ ಇಲಾಖೆ', place: 'ಬೆಳ್ಳಂದೂರು', period: '2025', name: 'ಆಶಾ', address: 'ಬೆಂಗಳೂರು', today: '2026-11-27' }, rules);
  assert.equal(await improveDraft(draft), draft, 'no key: unchanged');

  process.env.GEMINI_API_KEY = 'test-placeholder';
  try {
    const good = { subject: { en: 'Trees cut near the lake', kn: 'ಕೆರೆಯ ಬಳಿ ಮರಗಳನ್ನು ಕಡಿದಿರುವುದು' }, points: [{ en: 'Copies of tree felling permissions', kn: 'ಮರ ಕಡಿಯಲು ನೀಡಿದ ಅನುಮತಿಗಳ ಪ್ರತಿಗಳು' }] };
    const fakeFetch = async (url, opts) => {
      assert.match(url, /generativelanguage\.googleapis\.com/);
      assert.equal(opts.headers['x-goog-api-key'], 'test-placeholder');
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] }) };
    };
    const improved = await improveDraft(draft, { fetchImpl: fakeFetch });
    assert.equal(improved.drafter, 'rules+llm');
    assert.equal(improved.points[0].text.kn, 'ಮರ ಕಡಿಯಲು ನೀಡಿದ ಅನುಮತಿಗಳ ಪ್ರತಿಗಳು');
    assert.equal(improved.fee.amount, draft.fee.amount, 'legal facts untouched');
    assert.equal(improved.dueDate, draft.dueDate);

    const broken = await improveDraft(draft, { fetchImpl: async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] }) }) });
    assert.equal(broken, draft);
    const down = await improveDraft(draft, { fetchImpl: async () => { throw new Error('offline'); } });
    assert.equal(down, draft);
  } finally {
    delete process.env.GEMINI_API_KEY;
  }
  assert.match(buildPrompt(draft), /Do not mention fees, deadlines/);
  assert.equal(parseLlmJson('{"points":[{"en":"a"}]}', ['kn', 'en']), null, 'missing language rejected');
});

test('extension support: translit, anonymous stats, extension-only CORS, demo form and scripts are served', async () => {
  await withServer(async (base) => {
    const tr = await (await fetch(`${base}/api/translate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'ಸಿದ್ದಮ್ಮ', to: 'en' }) })).json();
    assert.deepEqual(tr, { text: 'Siddamma', engine: 'mahiti-translit' });

    assert.equal((await fetch(`${base}/api/stat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event: 'form_filled', fields: 7 }) })).status, 204);
    assert.equal((await fetch(`${base}/api/stat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event: 'name', value: 'Siddamma' }) })).status, 400);
    const st = await (await fetch(`${base}/api/stats`)).json();
    assert.ok(st.forms >= 1);
    assert.ok(!JSON.stringify(st).includes('Siddamma'));

    const ext = await fetch(`${base}/api/health`, { headers: { origin: 'chrome-extension://abcdefghijklmnopabcdefghijklmnop' } });
    assert.equal(ext.headers.get('access-control-allow-origin'), 'chrome-extension://abcdefghijklmnopabcdefghijklmnop');
    const evil = await fetch(`${base}/api/health`, { headers: { origin: 'https://evil.example' } });
    assert.equal(evil.headers.get('access-control-allow-origin'), null);

    assert.equal((await fetch(`${base}/demo/ration-card-form.html`)).status, 200);
    assert.equal((await fetch(`${base}/extension/content.js`)).status, 200);
    assert.equal((await fetch(`${base}/extension/lib/formkit.js`)).status, 200);
  });
});

test('with no VerbX key, speech endpoints say "use the browser" and nothing is called', async () => {
  await withServer(async (base) => {
    const tts = await fetch(`${base}/api/tts`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'ನಮಸ್ಕಾರ', lang: 'kn' }) });
    assert.equal(tts.status, 503);
    const stt = await fetch(`${base}/api/stt`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ audio_base64: 'AAAA', lang: 'kn' }) });
    assert.equal(stt.status, 503);
  });
});

test('impact counts: only numbers are kept; user tests come from a real file or are absent', async () => {
  const { userTests } = await import('../src/stats.js');
  const { writeFileSync, mkdtempSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  assert.equal(userTests('/no/such/USER-TESTS.md'), null);
  const f = join(mkdtempSync(join(tmpdir(), 'mahiti-')), 'USER-TESTS.md');
  writeFileSync(f, '| date | who | language | finished unaided | minutes |\n|---|---|---|---|---|\n| 2026-12-13 | P1 | kn | yes | 4 |\n| 2026-12-13 | P2 | kn | no | 7 |\n');
  assert.deepEqual(userTests(f), { people: 2, unaided: 1 });
  await withServer(async (base) => {
    await fetch(`${base}/api/stat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event: 'draft_made', lang: 'kn', seconds: 95, name: 'x' }) });
    const st = await (await fetch(`${base}/api/stats`)).json();
    assert.ok(st.drafts >= 1);
    assert.equal(st.langs.kn >= 1, true);
    assert.ok(!('name' in st));
  });
});

test('OpenAI is used first when its key is set; a bad reply keeps the rules draft', async () => {
  process.env.OPENAI_API_KEY = 'test-placeholder';
  const rules = loadRules();
  const d = buildDraft({ lang: 'kn', question: 'ಕೆರೆಯ ಬಳಿ ಮರಗಳನ್ನು ಕಡಿದಿದ್ದಾರೆ', officeText: 'ಅರಣ್ಯ ಇಲಾಖೆ', place: 'ಬೆಳ್ಳಂದೂರು', period: '2026', name: 'ಆಶಾ', address: 'ಬೆಳ್ಳಂದೂರು', bpl: false, today: '2026-12-13' }, rules);
  let called = '';
  const reply = { subject: { kn: 'ಮರ ಕಡಿತದ ದಾಖಲೆಗಳು', en: 'Records of tree felling' }, points: [{ kn: 'ಮರ ಕಡಿಯಲು ನೀಡಿದ ಅನುಮತಿಯ ಪ್ರತಿ.', en: 'Copy of the permission given to fell the trees.' }] };
  const ok = async (url, init) => { called = url; assert.match(init.headers.authorization, /^Bearer /); return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] })); };
  const improved = await improveDraft(d, { fetchImpl: ok });
  assert.match(called, /api\.openai\.com/);
  assert.equal(improved.drafter, 'rules+llm');
  assert.equal(improved.points[0].text.en, 'Copy of the permission given to fell the trees.');
  assert.equal(improved.fee.amount, d.fee.amount); // legal facts untouched
  const bad = async () => new Response(JSON.stringify({ choices: [{ message: { content: 'not json' } }] }));
  assert.equal((await improveDraft(d, { fetchImpl: bad })).drafter, 'rules');
  delete process.env.OPENAI_API_KEY;
});
