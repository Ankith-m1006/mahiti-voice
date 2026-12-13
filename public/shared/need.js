// What Mahiti says about a service need, in the person's language, and the
// on-device "Recent" list (every service or request started, its step and
// the documents still missing) so Mahiti can pick up where they stopped.

export const NEED_SAY = {
  wait: { kn: 'ಸ್ವಲ್ಪ ಕಾಯಿರಿ, ನಾನು ನೋಡುತ್ತೇನೆ.', hi: 'थोड़ा रुकिए, मैं देखती हूँ।', en: 'Please wait, let me check.' },
  service: { kn: 'ಇದು {s}.', hi: 'यह {s} है।', en: 'This is {s}.' },
  dept: { kn: 'ಇದನ್ನು {d} ನೋಡಿಕೊಳ್ಳುತ್ತದೆ.', hi: 'यह {d} देखता है।', en: 'It is handled by {d}.' },
  aloneYes: { kn: 'ನೀವೇ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಅರ್ಜಿ ಹಾಕಬಹುದು.', hi: 'आप खुद ऑनलाइन आवेदन कर सकते हैं।', en: 'You can apply online yourself.' },
  aloneNo: { kn: 'ಇದನ್ನು ನೀವೊಬ್ಬರೇ ಹಾಕಲು ಆಗುವುದಿಲ್ಲ; ಹತ್ತಿರದ ಗ್ರಾಮ ಒನ್ ಅಥವಾ ಬಾಪೂಜಿ ಸೇವಾ ಕೇಂದ್ರಕ್ಕೆ ಹೋಗಿ. ದಾಖಲೆಗಳನ್ನು ಸಿದ್ಧ ಮಾಡಿಕೊಳ್ಳಿ.', hi: 'यह आप अकेले नहीं कर सकते; नज़दीकी ग्राम वन या बापूजी सेवा केंद्र जाइए। दस्तावेज़ तैयार रखिए।', en: "You can't apply alone; visit your nearest Grama One or Bapuji Seva Kendra. Keep the documents ready." },
  aloneUnsure: { kn: 'ಆನ್‌ಲೈನ್ ಅಥವಾ ಗ್ರಾಮ ಒನ್ ಕೇಂದ್ರದಲ್ಲಿ ಹಾಕಬಹುದು.', hi: 'ऑनलाइन या ग्राम वन केंद्र पर आवेदन हो सकता है।', en: 'You can apply online or at a Grama One centre.' },
  docs: { kn: 'ಬೇಕಾದ ದಾಖಲೆಗಳು: {l}.', hi: 'ज़रूरी दस्तावेज़: {l}।', en: 'Documents needed: {l}.' },
  docsMore: { kn: 'ಮತ್ತು ಇನ್ನೂ {n}; ಎಲ್ಲವೂ ಪರದೆಯ ಮೇಲಿದೆ.', hi: 'और {n} और; सब स्क्रीन पर हैं।', en: 'and {n} more, all on the screen.' },
  fee: { kn: 'ಶುಲ್ಕ: {t}.', hi: 'शुल्क: {t}।', en: 'Fee: {t}.' },
  time: { kn: 'ಕಾಲಮಿತಿ: {t}.', hi: 'समय-सीमा: {t}।', en: 'Time limit: {t}.' },
  amount: { kn: 'ಎಷ್ಟು ಹಣ ಬರುತ್ತದೆ ಎಂಬುದು ಖಚಿತವಾಗಿ ಸಿಗಲಿಲ್ಲ; ದಯವಿಟ್ಟು ಸಹಾಯವಾಣಿ 1902 ನಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.', hi: 'कितनी रकम मिलेगी, यह पक्का नहीं मिला; कृपया हेल्पलाइन 1902 पर पुष्टि करें।', en: 'I could not find the exact amount; please confirm on helpline 1902.' },
  confirm: { kn: 'ಇದರಲ್ಲಿ ಕೆಲವು ವಿಷಯ ಖಚಿತವಿಲ್ಲ, ದಯವಿಟ್ಟು ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.', hi: 'इसमें कुछ बातें पक्की नहीं हैं, कृपया दफ़्तर में पुष्टि करें।', en: 'Some of this is not confirmed; please check at the office.' },
  next: { kn: 'ವೆಬ್‌ಸೈಟ್ ತೆರೆಯಲೇ? "ತೆರೆ" ಎನ್ನಿ.', hi: 'वेबसाइट खोलूँ? "खोलो" बोलिए।', en: 'Shall I open the website? Say "open".' },
  saved: { kn: 'ಸರಿ, ದಾಖಲೆಗಳು ಸಿಕ್ಕಾಗ ಯಾವಾಗ ಬೇಕಾದರೂ ಬನ್ನಿ. ಇದನ್ನು ಇತ್ತೀಚಿನವುಗಳಲ್ಲಿ ಉಳಿಸಿದ್ದೇನೆ.', hi: 'ठीक है, दस्तावेज़ मिलने पर कभी भी आइए। मैंने इसे हाल के कामों में सहेज लिया है।', en: 'All right, come back any time once you have the documents. I saved this in Recent.' },
  resume: { kn: 'ನೀವು {s} ಇಲ್ಲಿ ನಿಲ್ಲಿಸಿದ್ದೀರಿ: {step}. ದಾಖಲೆಗಳು ಸಿಕ್ಕಿದೆಯೇ?', hi: 'आपने {s} यहाँ छोड़ा था: {step}। क्या दस्तावेज़ मिल गए?', en: 'You stopped {s} here: {step}. Did you get the documents?' },
  claimAsk: { kn: 'ಕೇಂದ್ರದವರು ಏನು ಹೇಳಿದರು? ಹೇಳಿ, ನಿಜವೇ ಎಂದು ನೋಡುತ್ತೇನೆ.', hi: 'केंद्र वालों ने क्या कहा? बताइए, मैं देखती हूँ सच है या नहीं।', en: 'What did the centre tell you? Say it and I will check if it is true.' },
  claimYes: { kn: 'ಹೌದು, ಅದು ಸರಿ.', hi: 'हाँ, यह सही है।', en: 'Yes, that is right.' },
  claimNo: { kn: 'ಇಲ್ಲ, ಅದು ಸರಿಯಲ್ಲ.', hi: 'नहीं, यह सही नहीं है।', en: 'No, that is not right.' },
  claimUnsure: { kn: 'ಖಚಿತವಾಗಿ ಹೇಳಲು ಆಗುತ್ತಿಲ್ಲ.', hi: 'पक्का नहीं कह सकती।', en: 'I am not sure.' },
  offline: { kn: 'ಈಗ ಮಾಹಿತಿ ಸಿಗುತ್ತಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', hi: 'अभी जानकारी नहीं मिल रही। थोड़ी देर बाद फिर कोशिश करें।', en: 'I cannot get this right now. Please try again in a moment.' },
};

export const NEED_UI = {
  dept: { kn: 'ಇಲಾಖೆ', hi: 'विभाग', en: 'Department' },
  alone: { kn: 'ನೀವೇ ಹಾಕಬಹುದೇ?', hi: 'खुद आवेदन?', en: 'Apply yourself?' },
  yes: { kn: 'ಹೌದು, ಆನ್‌ಲೈನ್', hi: 'हाँ, ऑनलाइन', en: 'Yes, online' },
  no: { kn: 'ಇಲ್ಲ, ಗ್ರಾಮ ಒನ್ / ಬಾಪೂಜಿ ಕೇಂದ್ರ', hi: 'नहीं, ग्राम वन / बापूजी केंद्र', en: 'No, Grama One / Bapuji Kendra' },
  unsure: { kn: 'ಆನ್‌ಲೈನ್ ಅಥವಾ ಕೇಂದ್ರ', hi: 'ऑनलाइन या केंद्र', en: 'Online or a centre' },
  open: { kn: 'ವೆಬ್‌ಸೈಟ್ ತೆರೆಯಿರಿ', hi: 'वेबसाइट खोलें', en: 'Open website' },
  later: { kn: 'ದಾಖಲೆ ಸಿದ್ಧವಾದಾಗ ಬರುತ್ತೇನೆ', hi: 'दस्तावेज़ तैयार होने पर', en: 'Get documents ready, come back' },
  claim: { kn: 'ಕೇಂದ್ರದವರು ಹೇಳಿದ್ದು ನಿಜವೇ?', hi: 'केंद्र ने जो कहा, सच है?', en: 'Is what the centre told me true?' },
  confirm: { kn: 'ದಯವಿಟ್ಟು ಖಚಿತಪಡಿಸಿ', hi: 'कृपया पुष्टि करें', en: 'please confirm' },
  fromFile: { kn: 'ಪರಿಶೀಲಿಸಿದ ಮಾಹಿತಿ', hi: 'जाँची हुई जानकारी', en: 'checked file' },
  fromPage: { kn: 'ಅಧಿಕೃತ ಪುಟ', hi: 'आधिकारिक पेज', en: 'official page' },
  fromModel: { kn: 'AI ಅಂದಾಜು', hi: 'AI अनुमान', en: 'AI estimate' },
  sources: { kn: 'ಮೂಲ', hi: 'स्रोत', en: 'Source' },
  state: { kn: 'ಇಂದು ಕರ್ನಾಟಕಕ್ಕೆ; ಇದೇ ವಿಧಾನ ಯಾವುದೇ ರಾಜ್ಯಕ್ಕೂ ಕೆಲಸ ಮಾಡುತ್ತದೆ.', hi: 'आज कर्नाटक के लिए; यही तरीका किसी भी राज्य में काम करता है।', en: 'Works for Karnataka today; the same approach works for any state.' },
  recent: { kn: 'ಇತ್ತೀಚಿನವು', hi: 'हाल के काम', en: 'Recent' },
  stepInfo: { kn: 'ಮಾಹಿತಿ ನೋಡಿದ್ದಾರೆ', hi: 'जानकारी देखी', en: 'Looked up' },
  stepSite: { kn: 'ವೆಬ್‌ಸೈಟ್ ತೆರೆದಿದ್ದಾರೆ', hi: 'वेबसाइट खोली', en: 'Website opened' },
  stepSubmitted: { kn: 'ಸಲ್ಲಿಸಲಾಗಿದೆ', hi: 'जमा किया', en: 'Submitted' },
  jump: { kn: '41 ದಿನಗಳ ನಂತರ (DEMO): ಸ್ಥಿತಿ ನೋಡಿ', hi: '41 दिन बाद (DEMO): स्थिति देखें', en: '41 days later (DEMO): check status' },
  stepDocs: { kn: 'ದಾಖಲೆ ಸಿದ್ಧಪಡಿಸುತ್ತಿದ್ದಾರೆ', hi: 'दस्तावेज़ तैयार कर रहे', en: 'Getting documents ready' },
};

export const say = (k, lang, vars = {}) => (NEED_SAY[k]?.[lang] ?? NEED_SAY[k]?.en ?? '').replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
export const ui = (k, lang) => NEED_UI[k]?.[lang] ?? NEED_UI[k]?.en ?? '';

// The lines Mahiti speaks for a need answer.
export function needLines(n) {
  const L = n.lang;
  const lines = [];
  if (n.name_text) lines.push(say('service', L, { s: n.name_text }));
  if (n.department?.text) lines.push(say('dept', L, { d: n.department.text }));
  lines.push(say(n.apply_alone === 'yes' ? 'aloneYes' : n.apply_alone === 'no' ? 'aloneNo' : 'aloneUnsure', L));
  const docs = n.documents?.value_list ?? n.documents?.value ?? [];
  if (docs.length) lines.push(say('docs', L, { l: docs.slice(0, 3).join(', ') }) + (docs.length > 3 ? ` ${say('docsMore', L, { n: docs.length - 3 })}` : ''));
  if (n.fee?.value) lines.push(say('fee', L, { t: n.fee.value }));
  if (n.time?.value) lines.push(say('time', L, { t: n.time.value }));
  if (n.amountUnknown) lines.push(say('amount', L));
  if (n.confirmAll || [n.department, n.documents, n.fee, n.time].some((f) => f && f.verified === false)) lines.push(say('confirm', L));
  if (n.portal?.official_url) lines.push(say('next', L));
  return lines;
}

// ---------- Recent (on this device) ----------
const KEY = 'mahiti.recent.v1';
export function loadRecent() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
export function saveRecent(item) {
  const list = loadRecent().filter((x) => x.id !== item.id);
  list.unshift({ ...item, at: Date.now() });
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 12))); } catch { /* full */ }
  return list;
}
export function forgetRecent(id) {
  try { localStorage.setItem(KEY, JSON.stringify(loadRecent().filter((x) => x.id !== id))); } catch { /* ignore */ }
}
