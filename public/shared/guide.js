// "How do I apply" by voice. Facts come only from
// rules/services-karnataka.json; anything not verified on an official page
// is spoken and shown with "please confirm". No browser APIs here.

import { containsAny, isCommand } from './lexicon.js';
import { t } from './i18n.js';

export const GUIDE_SAY = {
  ask: {
    en: 'Which service do you need? For example: ration card, income certificate, passport, Aadhaar update, or pension.',
    kn: 'ಯಾವ ಸೇವೆ ಬೇಕು? ಉದಾಹರಣೆಗೆ: ಪಡಿತರ ಚೀಟಿ, ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರ, ಪಾಸ್‌ಪೋರ್ಟ್, ಆಧಾರ್ ನವೀಕರಣ, ಅಥವಾ ಪಿಂಚಣಿ.',
    hi: 'कौन-सी सेवा चाहिए? जैसे: राशन कार्ड, आय प्रमाण पत्र, पासपोर्ट, आधार अपडेट, या पेंशन।',
  },
  notFound: {
    en: 'I do not have that service yet. I know ration card, income or caste certificate, passport, Aadhaar update and pension.',
    kn: 'ಆ ಸೇವೆ ಇನ್ನೂ ನನ್ನ ಬಳಿ ಇಲ್ಲ. ಪಡಿತರ ಚೀಟಿ, ಆದಾಯ ಅಥವಾ ಜಾತಿ ಪ್ರಮಾಣ ಪತ್ರ, ಪಾಸ್‌ಪೋರ್ಟ್, ಆಧಾರ್ ನವೀಕರಣ, ಪಿಂಚಣಿ ಗೊತ್ತು.',
    hi: 'यह सेवा अभी मेरे पास नहीं है। मुझे राशन कार्ड, आय या जाति प्रमाण पत्र, पासपोर्ट, आधार अपडेट और पेंशन पता है।',
  },
  rightNow: { en: 'Right now: {t}', kn: 'ಈಗಿನ ಸ್ಥಿತಿ: {t}', hi: 'अभी: {t}' },
  where: { en: 'Where to apply: {t}.', kn: 'ಎಲ್ಲಿ ಅರ್ಜಿ ಹಾಕಬೇಕು: {t}.', hi: 'कहाँ आवेदन करें: {t}।' },
  fee: { en: 'Fee: {t}.', kn: 'ಶುಲ್ಕ: {t}.', hi: 'शुल्क: {t}।' },
  days: { en: 'Time: {t}.', kn: 'ಸಮಯ: {t}.', hi: 'समय: {t}।' },
  confirm: { en: 'Please confirm this.', kn: 'ದಯವಿಟ್ಟು ಇದನ್ನು ದೃಢೀಕರಿಸಿಕೊಳ್ಳಿ.', hi: 'कृपया इसकी पुष्टि कर लें।' },
  docsIntro: { en: 'You need {n} documents. Say next after each one.', kn: '{n} ದಾಖಲೆಗಳು ಬೇಕು. ಪ್ರತಿಯೊಂದರ ನಂತರ ಮುಂದೆ ಎನ್ನಿ.', hi: '{n} दस्तावेज़ चाहिए। हर एक के बाद आगे बोलिए।' },
  doc: { en: 'Document {i}: {t}.', kn: 'ದಾಖಲೆ {i}: {t}.', hi: 'दस्तावेज़ {i}: {t}।' },
  docsDone: {
    en: 'That is all. You can open the official page, or fill the form with Mahiti.',
    kn: 'ಅಷ್ಟೇ. ಅಧಿಕೃತ ಪುಟ ತೆರೆಯಬಹುದು, ಅಥವಾ ಮಾಹಿತಿಯಿಂದ ಅರ್ಜಿ ತುಂಬಿಸಬಹುದು.',
    hi: 'बस इतना ही। आप आधिकारिक पेज खोल सकते हैं, या माहिती से फ़ॉर्म भर सकते हैं।',
  },
  nextOrBack: { en: 'Say next, back, or another service.', kn: 'ಮುಂದೆ, ಹಿಂದೆ, ಅಥವಾ ಬೇರೆ ಸೇವೆಯ ಹೆಸರು ಹೇಳಿ.', hi: 'आगे, पीछे, या दूसरी सेवा का नाम बोलिए।' },
};

const say = (k, lang, vars) => t(GUIDE_SAY, k, lang, vars);

export function findService(text, services) {
  let best = null; let score = 0;
  for (const s of services) {
    const n = s.keywords.filter((k) => containsAny(text, [k])).length;
    if (n > score) { best = s; score = n; }
  }
  return best;
}

// The words for one fact in the chosen language, falling back to English.
export function factText(f, lang) {
  if (!f) return '';
  if (lang === 'kn' && f.value_kn) return f.value_kn;
  if (lang === 'hi' && f.value_hi) return f.value_hi;
  return Array.isArray(f.value) ? f.value.join(', ') : String(f.value ?? '');
}

export function docsOf(s, lang) {
  const d = s.documents ?? {};
  return (lang === 'kn' && d.value_kn) ? d.value_kn : (d.value ?? []);
}

function withConfirm(line, fact, lang) {
  return fact && fact.verified === false ? `${line} ${say('confirm', lang)}` : line;
}

export function guideStart(lang) {
  return { state: { lang, service: null, doc: -1 }, say: [say('ask', lang)] };
}

// The summary read out when a service is chosen.
export function serviceLines(s, lang) {
  const lines = [];
  if (s.status) lines.push(withConfirm(say('rightNow', lang, { t: factText(s.status, lang) }), s.status, lang));
  const where = lang === 'kn' && s.portal?.where_kn ? s.portal.where_kn : (s.offline?.value?.[0] ?? factText(s.portal, lang));
  if (where) lines.push(withConfirm(say('where', lang, { t: where }), s.portal, lang));
  if (s.fee) lines.push(withConfirm(say('fee', lang, { t: factText(s.fee, lang) }), s.fee, lang));
  if (s.time) lines.push(withConfirm(say('days', lang, { t: factText(s.time, lang) }), s.time, lang));
  const docs = docsOf(s, lang);
  if (docs.length) lines.push(say('docsIntro', lang, { n: docs.length }));
  return lines;
}

function docLine(s, lang, i) {
  const docs = docsOf(s, lang);
  return withConfirm(say('doc', lang, { i: i + 1, t: docs[i] }), s.documents, lang);
}

export function guideHandle(state, text, services) {
  const lang = state.lang;
  const other = findService(text, services);
  if (other && (!state.service || other.id !== state.service.id || !isCommand(text, 'ok'))) {
    const docs = docsOf(other, lang);
    const next = { ...state, service: other, doc: docs.length ? 0 : -1 };
    const lines = serviceLines(other, lang);
    if (docs.length) lines.push(docLine(other, lang, 0));
    return { state: next, say: lines, effects: ['service'] };
  }
  if (!state.service) return { state, say: [say('notFound', lang)], effects: [] };
  const docs = docsOf(state.service, lang);
  if (isCommand(text, 'back', 3)) {
    const i = Math.max(0, state.doc - 1);
    return { state: { ...state, doc: i }, say: [docLine(state.service, lang, i)], effects: ['doc'] };
  }
  if (isCommand(text, 'ok', 3) || isCommand(text, 'yes', 3)) {
    const i = state.doc + 1;
    if (i >= docs.length) return { state: { ...state, doc: docs.length }, say: [say('docsDone', lang)], effects: ['docsDone'] };
    return { state: { ...state, doc: i }, say: [docLine(state.service, lang, i)], effects: ['doc'] };
  }
  return { state, say: [say('nextOrBack', lang)], effects: [] };
}
