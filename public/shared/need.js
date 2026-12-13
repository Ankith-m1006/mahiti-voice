// What Mahiti says about a service need, in the person's language, and the
// on-device "Recent" list (every service or request started, its step and
// the documents still missing) so Mahiti can pick up where they stopped.

export const NEED_SAY = {
  ackHere: { kn: 'ಸರಿ, {s}. ಇದಕ್ಕೆ ಇಲ್ಲೇ ಅರ್ಜಿ ಹಾಕಬಹುದು.', hi: 'ठीक है, {s}। इसके लिए यहीं आवेदन कर सकते हैं।', en: 'OK, {s}. You can apply for it right here.' },
  ackCentre: { kn: 'ಸರಿ, {s}. ಇದನ್ನು ನೀವೊಬ್ಬರೇ ಹಾಕಲು ಆಗುವುದಿಲ್ಲ; ಹತ್ತಿರದ ಗ್ರಾಮ ಒನ್ ಅಥವಾ ಬಾಪೂಜಿ ಸೇವಾ ಕೇಂದ್ರಕ್ಕೆ ಹೋಗಬೇಕು.', hi: 'ठीक है, {s}। यह आप अकेले नहीं कर सकते; नज़दीकी ग्राम वन या बापूजी सेवा केंद्र जाना होगा।', en: "OK, {s}. You can't apply alone; you need to visit your nearest Grama One or Bapuji Seva Kendra." },
  ackPlain: { kn: 'ಸರಿ, {s}.', hi: 'ठीक है, {s}।', en: 'OK, {s}.' },
  docCount: { kn: 'ಇದಕ್ಕೆ {n} ದಾಖಲೆಗಳು ಬೇಕು. ಪಟ್ಟಿ ಪರದೆಯ ಮೇಲಿದೆ.', hi: 'इसके लिए {n} दस्तावेज़ चाहिए। सूची स्क्रीन पर है।', en: 'You need {n} documents. The list is on the screen.' },
  askReady: { kn: 'ಈ ದಾಖಲೆಗಳು ನಿಮ್ಮ ಬಳಿ ಸಿದ್ಧವಿದೆಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.', hi: 'क्या ये दस्तावेज़ आपके पास तैयार हैं? हाँ या नहीं बोलिए।', en: 'Do you have these documents ready? Say yes or no.' },
  readyYes: { kn: 'ಸರಿ, ಈಗಲೇ ಅರ್ಜಿ ಹಾಕೋಣ. ಅರ್ಜಿ ಪುಟ ತೆರೆಯುತ್ತಿದ್ದೇನೆ; ಅಲ್ಲಿ ತುಂಬಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.', hi: 'ठीक है, अभी आवेदन करते हैं। आवेदन पेज खोल रही हूँ; वहाँ भरने में मदद करूँगी।', en: "OK, let's apply now. I am opening the application page; I will help you fill it there." },
  readyNo: { kn: 'ಸರಿ. ಪರದೆಯ ಮೇಲಿನ ದಾಖಲೆಗಳನ್ನು ಸಿದ್ಧ ಮಾಡಿಕೊಂಡು ಬನ್ನಿ. ನೀವು ಮತ್ತೆ ಬಂದಾಗ, ಇಲ್ಲಿಂದಲೇ ಮುಂದುವರಿಸೋಣ.', hi: 'ठीक है। स्क्रीन पर दिए दस्तावेज़ तैयार करके आइए। आप फिर आएँगे तो यहीं से आगे बढ़ेंगे।', en: "All right. Get the documents on the screen ready and come back. When you return, we'll continue from here." },
  welcomeBack: { kn: 'ಮತ್ತೆ ಸ್ವಾಗತ. ನೀವು {s} ಗೆ ದಾಖಲೆಗಳನ್ನು ಸಿದ್ಧ ಮಾಡುತ್ತಿದ್ದೀರಿ. ಈಗ ದಾಖಲೆಗಳು ಸಿದ್ಧವಿದೆಯೇ?', hi: 'फिर से स्वागत है। आप {s} के लिए दस्तावेज़ तैयार कर रहे थे। क्या अब दस्तावेज़ तैयार हैं?', en: 'Welcome back. You were getting the documents ready for {s}. Are they ready now?' },
  readyAgain: { kn: 'ಸರಿ, ಸಿದ್ಧ ಮಾಡಿಕೊಂಡು ಬನ್ನಿ. ಯಾವಾಗ ಬೇಕಾದರೂ ಬನ್ನಿ.', hi: 'ठीक है, तैयार करके आइए। कभी भी आइए।', en: 'All right, get them ready and come back any time.' },
  yesOrNo: { kn: 'ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.', hi: 'कृपया हाँ या नहीं बोलिए।', en: 'Please say yes or no.' },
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
  readyQ: { kn: 'ದಾಖಲೆಗಳು ಸಿದ್ಧವಿದೆಯೇ?', hi: 'दस्तावेज़ तैयार हैं?', en: 'Documents ready?' },
  readyY: { kn: 'ಹೌದು, ಸಿದ್ಧವಿದೆ · ಅರ್ಜಿ ಹಾಕೋಣ', hi: 'हाँ, तैयार हैं · आवेदन करें', en: "Yes, ready · let's apply" },
  readyN: { kn: 'ಇಲ್ಲ, ಇನ್ನೂ ಇಲ್ಲ', hi: 'नहीं, अभी नहीं', en: 'No, not yet' },
  docsNeeded: { kn: 'ಬೇಕಾದ ದಾಖಲೆಗಳು', hi: 'ज़रूरी दस्तावेज़', en: 'Documents needed' },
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
  const name = n.name_text || n.name_en;
  const lines = [say(n.apply_alone === 'no' ? 'ackCentre' : n.apply_alone === 'yes' ? 'ackHere' : 'ackPlain', L, { s: name })];
  const facts = [];
  if (n.department?.text) facts.push(say('dept', L, { d: n.department.text }));
  if (n.time?.value) facts.push(say('time', L, { t: n.time.value }));
  if (n.fee?.value) facts.push(say('fee', L, { t: n.fee.value }));
  if (facts.length) lines.push(facts.join(' '));
  if (n.amountUnknown) lines.push(say('amount', L));
  const docs = n.documents?.value_list ?? n.documents?.value ?? [];
  if (docs.length) lines.push(say('docCount', L, { n: docs.length }));
  if (n.confirmAll || [n.department, n.documents, n.fee, n.time].some((f) => f && f.verified === false)) lines.push(say('confirm', L));
  lines.push(say('askReady', L));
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
