import test from 'node:test';
import assert from 'node:assert/strict';
import { stt, tts, translate, verbxEnabled } from '../src/verbx.js';
import { loadEnv } from '../src/env.js';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

function fake(responses) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : null });
    const r = responses.shift();
    return new Response(r.body ?? '', { status: r.status ?? 200, headers: r.headers ?? {} });
  };
  return { impl, calls };
}

test('no key: nothing is called and every helper returns null', async () => {
  delete process.env.VERBX_API_KEY;
  const f = fake([]);
  assert.equal(verbxEnabled(), false);
  assert.equal(await stt('AAAA', 'kn', { fetchImpl: f.impl }), null);
  assert.equal(await tts('ನಮಸ್ಕಾರ', 'kn', { fetchImpl: f.impl }), null);
  assert.equal(f.calls.length, 0);
});

test('STT and translate send the documented body and headers', async () => {
  process.env.VERBX_API_KEY = 'vx_test';
  const f = fake([{ body: JSON.stringify({ text: ' ವಾರ್ಡ್ 14 ', language: 'kn' }) }, { body: JSON.stringify({ text: 'Ward 14' }) }]);
  assert.equal(await stt('QUJD', 'kn', { fetchImpl: f.impl }), 'ವಾರ್ಡ್ 14');
  assert.equal(await translate('ವಾರ್ಡ್ 14', 'kn', 'en', { fetchImpl: f.impl }), 'Ward 14');
  assert.match(f.calls[0].url, /\/v1\/stt$/);
  assert.deepEqual(f.calls[0].body, { audio_base64: 'QUJD', language: 'kn' });
  assert.equal(f.calls[0].init.headers['x-api-key'], 'vx_test');
  assert.equal(f.calls[0].init.headers['X-VerbX-Shell'], 'saas');
  assert.deepEqual(f.calls[1].body, { text: 'ವಾರ್ಡ್ 14', source_lang: 'kn', target_lang: 'en' });
  delete process.env.VERBX_API_KEY;
});

test('429 is retried with the same Idempotency-Key; 402 falls back; TTS is cached', async () => {
  process.env.VERBX_API_KEY = 'vx_test';
  const f = fake([{ status: 429, headers: { 'retry-after': '0' } }, { body: 'ID3mp3' }]);
  const mp3 = await tts('ಸರಿ, ವಾರ್ಡ್ 14 ಮಾಡಿದೆ.', 'kn', { fetchImpl: f.impl });
  assert.equal(mp3.toString(), 'ID3mp3');
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[0].init.headers['Idempotency-Key'], f.calls[1].init.headers['Idempotency-Key']);
  assert.deepEqual(f.calls[0].body, { text: 'ಸರಿ, ವಾರ್ಡ್ 14 ಮಾಡಿದೆ.', options: { language: 'kn', format: 'mp3' } });
  const again = await tts('ಸರಿ, ವಾರ್ಡ್ 14 ಮಾಡಿದೆ.', 'kn', { fetchImpl: f.impl });
  assert.equal(again.toString(), 'ID3mp3');
  assert.equal(f.calls.length, 2);
  const g = fake([{ status: 402, body: '{"error":"wallet"}' }]);
  assert.equal(await stt('QUJD', 'kn', { fetchImpl: g.impl }), null);
  delete process.env.VERBX_API_KEY;
});

test('.env loader reads KEY=value, skips comments and blanks, never overrides', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mahiti-'));
  const file = join(dir, '.env');
  writeFileSync(file, '# comment\nMAHITI_T1=abc\nMAHITI_T2=\nMAHITI_T3="quoted"\nPORT_T=1\n');
  process.env.PORT_T = '9';
  loadEnv(file);
  assert.equal(process.env.MAHITI_T1, 'abc');
  assert.equal(process.env.MAHITI_T2, undefined);
  assert.equal(process.env.MAHITI_T3, 'quoted');
  assert.equal(process.env.PORT_T, '9');
});

test('voice order: Sarvam first, VerbX when Sarvam fails', async () => {
  const { sarvamTts } = await import('../src/sarvam.js');
  process.env.SARVAM_API_KEY = 'sk_test';
  const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(40)]).toString('base64');
  let body = null;
  const ok = async (url, init) => { body = JSON.parse(init.body); assert.match(url, /text-to-speech$/); assert.equal(init.headers['api-subscription-key'], 'sk_test'); return new Response(JSON.stringify({ audios: [wav] })); };
  const out = await sarvamTts('ನಮಸ್ಕಾರ', 'kn', { fetchImpl: ok });
  assert.equal(out.type, 'audio/wav');
  assert.equal(body.target_language_code, 'kn-IN');
  assert.equal(await sarvamTts('ನಮಸ್ಕಾರ', 'kn', { fetchImpl: async () => new Response('{}', { status: 429 }) }), null);
  delete process.env.SARVAM_API_KEY;
  assert.equal(await sarvamTts('ನಮಸ್ಕಾರ', 'kn', { fetchImpl: ok }), null);
});
