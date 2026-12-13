import { loadEnv } from './src/env.js';

loadEnv();
const { createApp } = await import('./src/app.js');

const port = Number(process.env.PORT) || 3000;
createApp().listen(port, '0.0.0.0', async () => {
  console.log(`Mahiti Voice on http://localhost:${port}`);
  if (process.env.MAHITI_PREWARM !== '0') (await import('./src/knowledge.js')).prewarmKnowledge();
  // With a VerbX key, make Mahiti's fixed Kannada questions ready to play.
  const { prewarmVoice, voiceEnabled } = await import('./src/voice.js');
  if (!voiceEnabled() || process.env.MAHITI_PREWARM === '0') return;
  const { SAY } = await import('./public/shared/i18n.js');
  const { GUIDE_SAY } = await import('./public/shared/guide.js');
  const fixed = [...Object.values(SAY), ...Object.values(GUIDE_SAY)].map((e) => e.kn).filter((t) => t && !t.includes('{'));
  const r = await prewarmVoice(fixed, 'kn');
  console.log(`voice ready: ${r.done} Kannada lines prepared (${Object.entries(r.engines ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'})`);
});
