import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldCheck, normalise, hintOnly, mergeHeard } from '../public/shared/ears.js';

test('the second layer runs only where it helps', () => {
  assert.equal(shouldCheck({ field: 'name', confidence: 0.95, chromeText: 'ಅಂಕಿತ್' }), true);
  assert.equal(shouldCheck({ field: 'number', confidence: 0.95, chromeText: '98' }), true);
  assert.equal(shouldCheck({ field: 'yesno', confidence: 0.95, chromeText: 'ಹೌದು' }), false);
  assert.equal(shouldCheck({ field: 'yesno', confidence: 0.5, chromeText: 'ಹೌದು' }), true);
  assert.equal(shouldCheck({ field: 'yesno', confidence: 0.9, chromeText: '' }), true);
});

test('normalising across scripts and spellings', () => {
  assert.equal(normalise('ಒಂಬತ್ತು ಎಂಟು ಡಬಲ್ ಏಳು', 'number'), normalise('9 8 7 7', 'number'));
  assert.equal(normalise('ಸಿದ್ದಮ್ಮ', 'name'), normalise('Siddamma', 'name'));
  assert.equal(normalise('Ankith', 'name'), normalise('Ankit', 'name'));
  assert.equal(normalise('S B I N 0 0 1 2 3 4 5', 'ifsc'), 'SBIN0012345');
});

test('hint-only transcripts are dropped (hallucination guard)', () => {
  const prompt = 'Kannada name. Numbers as digits. Ward, taluk, district.';
  assert.equal(hintOnly('Kannada name', prompt), true);
  assert.equal(hintOnly('', prompt), true);
  assert.equal(hintOnly('Siddamma', prompt), false);
  assert.equal(mergeHeard({ chrome: 'ಅಂಕಿತ್', ears: 'Kannada name.', field: 'name', prompt }).status, 'chrome-only');
});

test('agree, differ, and fall back to Chrome when the second layer is silent or slow', () => {
  assert.deepEqual(mergeHeard({ chrome: 'ಒಂಬತ್ತು ಎಂಟು', ears: '98', field: 'number' }), { use: 'ಒಂಬತ್ತು ಎಂಟು', status: 'agree', choices: [] });
  const d = mergeHeard({ chrome: 'ಒಂಬತ್ತು ಎಂಟು', ears: '96', field: 'number' });
  assert.equal(d.status, 'differ');
  assert.deepEqual(d.choices, ['ಒಂಬತ್ತು ಎಂಟು', '96']);
  assert.deepEqual(mergeHeard({ chrome: 'ಹೌದು', ears: null, field: 'yesno' }), { use: 'ಹೌದು', status: 'chrome-only', choices: [] });
  assert.equal(mergeHeard({ chrome: '', ears: 'ಗುಬ್ಬಿ', field: 'address' }).use, 'ಗುಬ್ಬಿ');
});

test('server transcription: prompt and language sent; timeout and errors return nothing', async () => {
  const { transcribe } = await import('../src/ears.js');
  process.env.OPENAI_API_KEY = 'test';
  let sent = null;
  const ok = async (url, init) => { sent = init.body; return new Response(JSON.stringify({ text: ' ಅಂಕಿತ್ ' })); };
  assert.equal(await transcribe(Buffer.from('abc'), 'audio/webm', 'name', { fetchImpl: ok }), 'ಅಂಕಿತ್');
  assert.equal(sent.get('language'), 'kn');
  assert.match(sent.get('prompt'), /only words actually heard/);
  const slow = (url, init) => new Promise((res, rej) => { init.signal.addEventListener('abort', () => rej(new Error('aborted'))); });
  const t0 = Date.now();
  assert.equal(await transcribe(Buffer.from('abc'), 'audio/webm', 'name', { fetchImpl: slow, timeoutMs: 60 }), null);
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(await transcribe(Buffer.from('abc'), 'audio/webm', 'name', { fetchImpl: async () => new Response('x', { status: 500 }) }), null);
  delete process.env.OPENAI_API_KEY;
  assert.equal(await transcribe(Buffer.from('abc'), 'audio/webm', 'name', { fetchImpl: ok }), null);
});
