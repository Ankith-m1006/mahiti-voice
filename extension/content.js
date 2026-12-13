// Mahiti on any government form: a floating ಮಾಹಿತಿ button that asks each
// field aloud, listens, fills it, reads it back, skips captcha/OTP and
// never presses Submit. Runs as a Chrome extension content script, or
// directly on a page with <script src=".../extension/content.js">.
(() => {
  if (window.__mahitiLoaded) return;
  window.__mahitiLoaded = true;

  const inExtension = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id;
  const scriptSrc = document.currentScript && document.currentScript.src;
  const base = inExtension ? chrome.runtime.getURL('') : (scriptSrc ? scriptSrc.replace(/content\.js.*$/, '') : '/extension/');

  const T = {
    kn: {
      brand: 'ಮಾಹಿತಿ', start: 'ಮಾಹಿತಿ', field: 'FIELD {i} OF {n}', heard: 'ಕೇಳಿದ್ದು · heard', wants: 'Form wants English',
      ask: '{label} ಏನು?', needAnswer: 'ದಯವಿಟ್ಟು {label} ಹೇಳಿ.', askSelect: '{label} ಯಾವುದು? {opts}', askRadio: '{label}: {opts}?', filled: '“{v}” ಎಂದು ತುಂಬಿದೆ. ಸರಿಯೇ?',
      notMatched: 'ಸರಿಯಾಗಿ ಸಿಗಲಿಲ್ಲ. ಮತ್ತೆ ಹೇಳಿ, ಅಥವಾ ಬಿಡಿ ಎನ್ನಿ.', captcha: 'ಇದು ಕ್ಯಾಪ್ಚಾ. ಇದನ್ನು ನೀವೇ ಟೈಪ್ ಮಾಡಿ.', otp: 'ಇದು ಒಟಿಪಿ. ಇದನ್ನು ನೀವೇ ಟೈಪ್ ಮಾಡಿ.',
      file: 'ಈ ಫೈಲ್ ಅನ್ನು ನೀವೇ ಲಗತ್ತಿಸಿ.', done: 'ಎಲ್ಲಾ ತುಂಬಿದೆ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ, ಸಲ್ಲಿಸುವ ಬಟನ್ ನೀವೇ ಒತ್ತಿ.', stopped: 'ನಿಲ್ಲಿಸಿದೆ.', none: 'ಈ ಪುಟದಲ್ಲಿ ತುಂಬಬೇಕಾದ ಜಾಗ ಸಿಗಲಿಲ್ಲ.',
      ok: 'ಸರಿ · ಮುಂದೆ', redo: 'ಬದಲಿಸಿ', skip: 'ಬಿಡಿ', stop: 'ನಿಲ್ಲಿಸಿ', type: 'ಟೈಪ್ ಮಾಡಿ…', send: 'ಕಳುಹಿಸಿ',
      foot: 'Unofficial helper · skips captcha and OTP · never submits · Call Mahiti 080 6539 3623', badgeFilled: 'filled by voice', badgeSkip: 'Skipped · you type this', submitNote: 'You press Submit. Mahiti never does.',
      forget: 'ನನ್ನ ಮಾಹಿತಿ ಮರೆತುಬಿಡಿ', askPin: 'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ {what} ಉಳಿಸಿದ್ದೀರಿ. ಬಳಸಲು PIN ಟೈಪ್ ಮಾಡಿ, ಅಥವಾ ಬಿಡಿ ಎನ್ನಿ.', badPin: 'PIN ಸರಿ ಇಲ್ಲ. ಮತ್ತೆ ಟೈಪ್ ಮಾಡಿ, ಅಥವಾ ಬಿಡಿ ಎನ್ನಿ.', offerLast4: '{what} ಕೊನೆಯ 4 ಅಂಕೆ {last4}. ಹಾಕಲೇ?', aadhaarWord: 'ಆಧಾರ್', accountWord: 'ಖಾತೆ', rationWord: 'ಪಡಿತರ ಚೀಟಿ', openPdf: 'PDF ಅನ್ನು ಮಾಹಿತಿಯಲ್ಲಿ ತೆರೆಯಿರಿ', reading: 'ಈ ಪುಟವನ್ನು ಓದುತ್ತಿದ್ದೇನೆ…',
      portalIs: 'ಇದು {name}.', nSchemes: 'ಇಲ್ಲಿ {n} ಯೋಜನೆಗಳಿವೆ.', schemeLine: '{name}. ಕೊನೆಯ ದಿನಾಂಕ {date}.', schemeNoDate: '{name}.',
      askCheck: 'ನಿಮಗೆ ಯಾವುದು ಸಿಗಬಹುದು ಎಂದು ನೋಡೋಣವೇ? ಕೆಲವು ಸಣ್ಣ ಪ್ರಶ್ನೆ ಕೇಳುತ್ತೇನೆ.', checkBtn: 'ಅರ್ಹತೆ ನೋಡಿ', fillBtn: 'ಅರ್ಜಿ ತುಂಬಿಸಿ',
      qCategory: 'ನಿಮ್ಮ ವರ್ಗ ಯಾವುದು? ಎಸ್‌ಸಿ, ಎಸ್‌ಟಿ, ಒಬಿಸಿ, ಅಥವಾ ಸಾಮಾನ್ಯ?', qLevel: 'ಯಾವ ತರಗತಿ ಅಥವಾ ಕೋರ್ಸ್?', qGender: 'ನೀವು ಮಹಿಳೆಯೇ ಪುರುಷರೇ?', qTax: 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಯಾರಾದರೂ ಆದಾಯ ತೆರಿಗೆ ಕಟ್ಟುತ್ತಾರೆಯೇ?', woman: 'ಮಹಿಳೆ', man: 'ಪುರುಷ', yesPay: 'ಹೌದು, ಕಟ್ಟುತ್ತಾರೆ', noPay: 'ಇಲ್ಲ', neither: 'ಯಾವುದೂ ಇಲ್ಲ', qIncome: 'ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ಎಷ್ಟು? ಉದಾಹರಣೆಗೆ, ಎರಡು ಲಕ್ಷ.',
      girl: 'ವಿದ್ಯಾರ್ಥಿನಿ', boy: 'ವಿದ್ಯಾರ್ಥಿ', general: 'ಸಾಮಾನ್ಯ',
      maybeIntro: 'ಈ ಪುಟದ ನಿಯಮಗಳ ಪ್ರಕಾರ ನೀವು ಇದಕ್ಕೆ ಅರ್ಹರಾಗಿರಬಹುದು: {names}. ಅಂತಿಮ ನಿರ್ಧಾರ ಕಚೇರಿಯದು.', noneMaybe: 'ಈ ಪುಟದ ನಿಯಮಗಳ ಪ್ರಕಾರ ಯಾವ ಯೋಜನೆಯೂ ಹೊಂದುತ್ತಿಲ್ಲ.',
      why_category: 'ವರ್ಗ ಹೊಂದುತ್ತಿಲ್ಲ', why_level: 'ಕೋರ್ಸ್ ಹೊಂದುತ್ತಿಲ್ಲ', why_gender: 'ವಿದ್ಯಾರ್ಥಿನಿಯರಿಗೆ ಮಾತ್ರ', why_income: 'ಆದಾಯ ಮಿತಿ ಮೀರಿದೆ', why_tax: 'ಆದಾಯ ತೆರಿಗೆ ಕಟ್ಟುವವರಿಗೆ ಇಲ್ಲ', checkYourself: 'ಇದನ್ನು ನೀವೇ ಪರಿಶೀಲಿಸಿ: {c}',
      docsFirst: 'ಮೊದಲು ಇವು ಸಿದ್ಧ ಇಡಿ: {docs}.', docsTitle: 'ಮೊದಲು ಸಿದ್ಧ ಇಡಿ', askSave: 'ನಿಮ್ಮ ಉತ್ತರಗಳನ್ನು ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮಾತ್ರ ಉಳಿಸಲೇ? ಮುಂದಿನ ಅರ್ಜಿಯಲ್ಲಿ ತಾನಾಗಿ ತುಂಬುತ್ತೇನೆ.', saveYes: 'ಹೌದು, ಉಳಿಸಿ', saveNo: 'ಬೇಡ',
      askFill: 'ಈಗ ಅರ್ಜಿ ತುಂಬಿಸಲೇ?', readFail: 'ಈ ಪುಟವನ್ನು ಓದಲು ಆಗಲಿಲ್ಲ. ಅರ್ಜಿ ತುಂಬಿಸಬಹುದು.', remembered: 'ಹಿಂದೆ ಹೇಳಿದ್ದು: “{v}”. ತುಂಬಿದೆ. ಸರಿಯೇ?', forgotten: 'ನಿಮ್ಮ ಉಳಿಸಿದ ಮಾಹಿತಿಯನ್ನು ಅಳಿಸಿದೆ.', notUnderstood: 'ಅರ್ಥವಾಗಲಿಲ್ಲ. ಬಟನ್ ಒತ್ತಿ ಅಥವಾ ಮತ್ತೆ ಹೇಳಿ.',
      watchReading: 'ಅರ್ಜಿಯ ಸ್ಥಿತಿ ಓದುತ್ತಿದ್ದೇನೆ…', watchLate: 'ನಿಮ್ಮ {service} ಅರ್ಜಿ {late} ಕೆಲಸದ ದಿನ ತಡವಾಗಿದೆ. ಸಕಾಲ ಕಾಲಮಿತಿ {days} ಕೆಲಸದ ದಿನ; {due} ರೊಳಗೆ ಆಗಬೇಕಿತ್ತು.',
      watchMoney: 'ಕಾನೂನಿನಂತೆ ಸಂಬಂಧಿತ ಅಧಿಕಾರಿ ಸುಮಾರು ₹{amount} ಪರಿಹಾರ ಕೊಡಬೇಕು. ಈ ಮೊತ್ತ ಸುದ್ದಿ ವರದಿಯ ದರ, ದಯವಿಟ್ಟು ದೃಢೀಕರಿಸಿ.', watchAsk: 'ಪರಿಹಾರಕ್ಕೆ ಅರ್ಜಿ ಮತ್ತು ವಿಳಂಬದ ಕಾರಣ ಕೇಳುವ ಮಾಹಿತಿ ಹಕ್ಕು ಅರ್ಜಿ ಬರೆಯಲೇ?',
      watchOnTime: 'ನಿಮ್ಮ {service} ಅರ್ಜಿಗೆ ಇನ್ನೂ ಸಮಯವಿದೆ: {due} ರೊಳಗೆ ಆಗಬೇಕು. ಆಗದಿದ್ದರೆ ನಾನು ನೆನಪಿಸುತ್ತೇನೆ.', watchDone: 'ನಿಮ್ಮ ಅರ್ಜಿ ಪೂರ್ಣಗೊಂಡಿದೆ.',
      watchRejected: 'ನಿಮ್ಮ {service} ಅರ್ಜಿ ತಿರಸ್ಕೃತವಾಗಿದೆ. ಕಾರಣ ಸರಿಯಿಲ್ಲದಿದ್ದರೆ ಮೇಲ್ಮನವಿ ಹಾಕಬಹುದು; ಅನ್ಯಾಯದ ತಿರಸ್ಕಾರಕ್ಕೆ ₹1,500 ವರೆಗೆ ಪರಿಹಾರ ಇದೆ, ದಯವಿಟ್ಟು ದೃಢೀಕರಿಸಿ. ಮೇಲ್ಮನವಿ ಬರೆಯಲೇ?',
      watchUnknown: 'ಈ ಸೇವೆಯ ಕಾಲಮಿತಿ ನನಗೆ ಗೊತ್ತಿಲ್ಲ. ಸ್ವೀಕೃತಿ ಚೀಟಿಯಲ್ಲಿ ನೋಡಿ.', writeBtn: 'ಅರ್ಜಿ ಬರೆಯಿರಿ', noThanks: 'ಬೇಡ',
      watchWarn: 'ಗಮನಿಸಿ: ಸುಳ್ಳು ದೂರಿಗೆ ₹1,500 ವರೆಗೆ ದಂಡ ಇರಬಹುದು. ತಡ ನಿಜವಾಗಿದ್ದಾಗ ಮಾತ್ರ ಸಲ್ಲಿಸಿ. ಮಾಹಿತಿ ಏನನ್ನೂ ಸಲ್ಲಿಸುವುದಿಲ್ಲ.', lettersReady: 'ಅರ್ಜಿಗಳು ಸಿದ್ಧ. ಓದಿ, ಸಹಿ ಮಾಡಿ, ನೀವೇ ಸಲ್ಲಿಸಿ.',
      copy: 'ನಕಲಿಸಿ', copied: 'ನಕಲಾಯಿತು', download: 'ಡೌನ್‌ಲೋಡ್', claimTitle: 'ಸಕಾಲ ಪರಿಹಾರ ಅರ್ಜಿ', rtiTitle: 'ಮಾಹಿತಿ ಹಕ್ಕು ಅರ್ಜಿ', appealTitle: 'ಮೇಲ್ಮನವಿ',
      wService: 'ಸೇವೆ', wApplied: 'ಸಲ್ಲಿಸಿದ ದಿನ', wDue: 'ಆಗಬೇಕಿದ್ದ ದಿನ', wLate: 'ತಡ', wOwed: 'ಪರಿಹಾರ (ಅಂದಾಜು)', wDays: 'ಕೆಲಸದ ದಿನ',
      listening: 'ಕೇಳುತ್ತಿದೆ… ಮಾತನಾಡಿ', speak: 'ಒತ್ತಿ ಮಾತನಾಡಿ', noMic: 'ಮೈಕ್ ಅನುಮತಿ ಸಿಗಲಿಲ್ಲ. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    },
    en: {
      brand: 'ಮಾಹಿತಿ', start: 'ಮಾಹಿತಿ', field: 'FIELD {i} OF {n}', heard: 'heard', wants: 'Form wants English',
      ask: 'Say the {label}.', needAnswer: 'Please say the {label}.', askSelect: 'Which {label}? {opts}', askRadio: '{label}: {opts}?', filled: 'Filled “{v}”. Is that right?',
      notMatched: 'I could not match that. Say it again, or say skip.', captcha: 'This is a captcha. Please type it yourself.', otp: 'This is an OTP. Please type it yourself.',
      file: 'Please attach this file yourself.', done: 'All filled. Please check and press Submit yourself.', stopped: 'Stopped.', none: 'I found no fields to fill on this page.',
      ok: 'OK · next', redo: 'Change', skip: 'Skip', stop: 'Stop', type: 'Type…', send: 'Send',
      foot: 'Unofficial helper · skips captcha and OTP · never submits · Call Mahiti 080 6539 3623', badgeFilled: 'filled by voice', badgeSkip: 'Skipped · you type this', submitNote: 'You press Submit. Mahiti never does.',
      forget: 'Forget my answers', askPin: 'Your profile has your {what}. Type your PIN to use it, or say skip.', badPin: 'That PIN is not right. Type it again, or say skip.', offerLast4: '{what} ending {last4}. Fill it?', aadhaarWord: 'Aadhaar', accountWord: 'account number', rationWord: 'ration card', openPdf: 'Open PDF in Mahiti', reading: 'Reading this page…',
      portalIs: 'This is {name}.', nSchemes: 'It lists {n} schemes.', schemeLine: '{name}. Last date {date}.', schemeNoDate: '{name}.',
      askCheck: 'Shall we see which ones may suit you? A few quick questions.', checkBtn: 'Check eligibility', fillBtn: 'Fill the form',
      qCategory: 'Your category: SC, ST, OBC or General?', qLevel: 'Which class or course?', qGender: 'Are you a woman or a man?', qTax: 'Does anyone in your family pay income tax?', woman: 'Woman', man: 'Man', yesPay: 'Yes, someone pays', noPay: 'No', neither: 'Neither', qIncome: 'Annual family income? For example, two lakh.',
      girl: 'Girl', boy: 'Boy', general: 'General',
      maybeIntro: 'By the rules on this page you may qualify for: {names}. The office decides.', noneMaybe: 'By the rules on this page, none of the schemes fit.',
      why_category: 'category does not match', why_level: 'course does not match', why_gender: 'for girls only', why_income: 'income is above the limit', why_tax: 'not for income-tax payers', checkYourself: 'Check this yourself: {c}',
      docsFirst: 'Keep these ready first: {docs}.', docsTitle: 'KEEP READY FIRST', askSave: 'Save your answers in this browser only, so the next form fills itself?', saveYes: 'Yes, save', saveNo: 'No',
      askFill: 'Shall I fill the form now?', readFail: 'I could not read this page. I can still fill the form.', remembered: 'You told me before: “{v}”. Filled. Is that right?', forgotten: 'Your saved answers are deleted.', notUnderstood: 'I did not get that. Tap a button or say it again.',
      watchReading: 'Reading the application status…', watchLate: 'Your {service} application is {late} working days late. The Sakala time limit is {days} working days; it was due by {due}.',
      watchMoney: 'By law the responsible official owes you about ₹{amount} in compensation. This rate is from a news report; please confirm.', watchAsk: 'Shall I write the compensation claim and an RTI asking the reason for the delay?',
      watchOnTime: 'Your {service} application still has time: it is due by {due}.', watchDone: 'Your application is complete.',
      watchRejected: 'Your {service} application was rejected. If the reason is wrong you can appeal; an unjustified rejection can carry up to ₹1,500 compensation, please confirm. Shall I write the appeal?',
      watchUnknown: 'I do not know the time limit for this service. Check your acknowledgement slip.', writeBtn: 'Write it', noThanks: 'No',
      watchWarn: 'Note: a false complaint can be fined up to ₹1,500. File only if the delay is real. Mahiti never submits anything.', lettersReady: 'Your letters are ready. Read, sign and submit them yourself.',
      copy: 'Copy', copied: 'Copied', download: 'Download', claimTitle: 'Sakala compensation claim', rtiTitle: 'RTI application', appealTitle: 'Appeal',
      wService: 'Service', wApplied: 'Applied on', wDue: 'Due by', wLate: 'Late', wOwed: 'Compensation (approx.)', wDays: 'working days',
      listening: 'Listening… speak now', speak: 'Tap to speak', noMic: 'No microphone permission. Type below.',
    },
  };
  // Mahiti speaks the person's language (Kannada), whatever the page is in.
  const lang = (() => {
    const q = new URLSearchParams(location.search).get('mahitilang');
    if (q) return q === 'en' ? 'en' : 'kn';
    try { if (/^#mahiti=/.test(location.hash)) { const it = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(8).split('&')[0])))); if (it.lang === 'en') return 'en'; } } catch { /* no intent */ }
    try { return localStorage.getItem('mahiti.lang') === 'en' ? 'en' : 'kn'; } catch { return 'kn'; }
  })();
  const tr = (k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.split(`{${a}}`).join(b), T[lang][k] ?? T.en[k] ?? k);

  const CHECK_SVG = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-0.15em"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  let kit = null;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const st = { fields: [], i: 0, phase: 'idle', pending: null, rec: null, running: false };

  // ---------- UI (Shadow DOM so the page's CSS can't break it) ----------
  const host = document.createElement('div');
  host.setAttribute('data-mahiti-ui', '');
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647; right: 0; bottom: 0;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
  <style>
    :host { all: initial; }
    * { box-sizing: border-box; font-family: Manrope, "Noto Sans Kannada", "Kannada Sangam MN", system-ui, sans-serif; }
    .fab { position: fixed; right: 22px; bottom: 22px; width: 76px; height: 76px; border-radius: 50%; border: 0; cursor: pointer;
      background: radial-gradient(circle at 34% 28%, #fff 0, #c7d4ff 22%, #4d74ff 55%, #13297a 100%);
      box-shadow: 0 18px 32px -12px rgba(47,91,255,.6), inset -6px -8px 14px rgba(10,20,70,.35); color: #fff; font-weight: 800; font-size: 14px; text-shadow: 0 1px 2px rgba(0,0,0,.4); }
    .fab:focus-visible, button:focus-visible, input:focus-visible { outline: 3px solid #2f5bff; outline-offset: 3px; }
    .panel { position: fixed; right: 18px; top: 18px; bottom: 18px; width: 360px; max-width: calc(100vw - 36px); border-radius: 24px; background: #f5f3ee; color: #141414;
      box-shadow: 0 0 0 1px rgba(20,20,20,.06), 0 30px 50px -24px rgba(20,20,20,.55); padding: 18px; display: flex; flex-direction: column; gap: 14px; overflow: auto; }
    .hidden { display: none !important; }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .brand { font-family: "Noto Serif Kannada", "Noto Sans Kannada", serif; font-weight: 900; font-size: 18px; }
    .lbl { font-size: 11px; font-weight: 700; letter-spacing: .16em; color: #6e6b66; text-transform: uppercase; }
    .bar { display: flex; gap: 4px; } .bar span { flex: 1; height: 3px; border-radius: 3px; background: #e2dfd8; } .bar span.on { background: #2f5bff; }
    .q { display: flex; align-items: center; gap: 14px; }
    .orbw { position: relative; width: 74px; height: 74px; display: grid; place-items: center; flex: none; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(47,91,255,.2); }
    .orb { width: 52px; height: 52px; border-radius: 50%; border: 0; cursor: pointer; background: radial-gradient(circle at 34% 28%, #fff 0, #c7d4ff 22%, #4d74ff 55%, #13297a 100%); box-shadow: 0 14px 26px -10px rgba(47,91,255,.6); }
    .listening .orbw { box-shadow: inset 0 0 0 2px rgba(47,91,255,.6); }
    .speaking .orb { animation: br 2.4s ease-in-out infinite; } @keyframes br { 50% { transform: scale(1.08); } }
    @media (prefers-reduced-motion: reduce) { .speaking .orb { animation: none; } }
    .question { margin: 0; font-family: "Noto Serif Kannada", "Noto Sans Kannada", serif; font-weight: 700; font-size: 19px; line-height: 1.4; }
    .card { background: #fff; border-radius: 16px; box-shadow: 0 0 0 1px rgba(20,20,20,.06); padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
    .card .row { font-size: 12.5px; } .card .k { color: #6e6b66; } .card .v { font-weight: 600; text-align: right; } .card .en { font-family: "Instrument Serif", Georgia, serif; font-size: 22px; color: #2f5bff; }
    .hr { height: 1px; background: rgba(20,20,20,.06); }
    .say { margin: 0; font-size: 13.5px; line-height: 1.5; color: #3b3a37; }
    .keys { margin-top: auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .keys button, .typed button { min-height: 46px; border: 0; border-radius: 14px; background: #fff; box-shadow: 0 0 0 1px rgba(20,20,20,.08); font-weight: 600; font-size: 14px; cursor: pointer; color: #141414; }
    .keys .go, .typed button { background: #2f5bff; color: #fff; box-shadow: none; }
    .typed { display: flex; gap: 8px; } .typed input { flex: 1; min-width: 0; min-height: 44px; border: 0; border-radius: 12px; padding: 0 12px; box-shadow: 0 0 0 1px rgba(20,20,20,.1); font-size: 14px; }
    .typed button { padding: 0 14px; }
    .talk { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 52px; border: 0; border-radius: 16px; background: #141414; color: #f5f3ee; font-weight: 700; font-size: 15px; cursor: pointer; }
    .talk .dot { width: 12px; height: 12px; border-radius: 50%; background: #8ea6ff; }
    .listening .talk { background: #2f5bff; }
    .listening .talk .dot { background: #fff; animation: pulse 1s ease-in-out infinite; }
    @keyframes pulse { 50% { transform: scale(1.5); opacity: .6; } }
    @media (prefers-reduced-motion: reduce) { .listening .talk .dot { animation: none; } }
    .live { margin: 0; min-height: 1.2em; font-size: 14px; color: #2f5bff; font-weight: 600; }
    .opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .opts button { min-height: 48px; border: 0; border-radius: 14px; background: #fff; box-shadow: 0 0 0 1px rgba(20,20,20,.1); font-weight: 600; font-size: 14px; cursor: pointer; color: #141414; }
    .confirming .typed { display: none; }
    .guiding .keys { display: none; }
    .guide { display: flex; flex-direction: column; gap: 8px; }
    .scheme { background: #fff; border-radius: 14px; box-shadow: 0 0 0 1px rgba(20,20,20,.06); padding: 10px 12px; font-size: 13px; line-height: 1.4; }
    .scheme b { display: block; font-size: 13.5px; }
    .scheme .meta { color: #6e6b66; font-size: 12px; }
    .scheme .tag { display: inline-block; margin-top: 4px; font-size: 11px; font-weight: 700; letter-spacing: .04em; }
    .scheme .tag.maybe { color: #2f5bff; } .scheme .tag.no { color: #6e6b66; } .scheme .tag.check { color: #b45309; }
    .docs { background: #141414; color: #f5f3ee; border-radius: 14px; padding: 10px 12px; font-size: 13px; line-height: 1.5; }
    .docs b { display: block; color: #8ea6ff; font-size: 11px; letter-spacing: .14em; margin-bottom: 4px; }
    .watch { background: #141414; color: #f5f3ee; border-radius: 16px; padding: 12px 14px; display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; font-size: 13px; }
    .watch .k { color: #a9a6a0; } .watch .late { color: #ff9b6b; font-weight: 700; } .watch .owed { color: #8ea6ff; font-weight: 700; }
    .letter { background: #fff; border-radius: 14px; box-shadow: 0 0 0 1px rgba(20,20,20,.08); padding: 10px 12px; font-size: 12.5px; }
    .letter b { display: block; margin-bottom: 4px; font-size: 13.5px; }
    .letter pre { white-space: pre-wrap; font: 12px/1.5 "Noto Sans Kannada", system-ui, sans-serif; margin: 0 0 8px; max-height: 160px; overflow: auto; background: #f5f3ee; border-radius: 8px; padding: 8px; }
    .letter .row2 { display: flex; gap: 8px; } .letter .row2 button { flex: 1; min-height: 40px; border: 0; border-radius: 10px; background: #f5f3ee; box-shadow: 0 0 0 1px rgba(20,20,20,.1); font-weight: 600; cursor: pointer; }
    .warn { background: #fff4e5; color: #8a4508; border-radius: 12px; padding: 8px 10px; font-size: 12px; line-height: 1.45; }
    .forget { background: none; border: 0; padding: 0; color: #6e6b66; text-decoration: underline; font-size: 11px; cursor: pointer; min-height: 24px; }
    .foot { margin: 0; font-size: 11px; color: #6e6b66; text-align: center; }
    .close { background: none; border: 0; font-size: 20px; cursor: pointer; color: #6e6b66; min-width: 44px; min-height: 44px; }
  </style>
  <button class="fab" part="fab" aria-label="Mahiti: fill this form by voice">ಮಾಹಿತಿ</button>
  <section class="panel hidden" role="dialog" aria-label="Mahiti voice form helper">
    <div class="row"><span class="brand">ಮಾಹಿತಿ</span><span class="row"><span class="lbl" id="count"></span><button class="close" aria-label="Close">×</button></span></div>
    <div class="bar" id="bar"></div>
    <div class="q"><div class="orbw"><button class="orb" id="orb" aria-label="Tap to speak"></button></div><p class="question" id="question"></p></div>
    <div class="card hidden" id="card">
      <div class="row"><span class="k">${T[lang].heard}</span><span class="v" id="heard"></span></div>
      <div class="hr" id="hr"></div>
      <div class="row" id="enRow"><span class="k">${T[lang].wants}</span><span class="en" id="enVal"></span></div>
    </div>
    <button class="talk" id="talk" type="button"><span class="dot"></span><span id="talkLabel">${T[lang].speak}</span></button>
    <p class="live" id="live" aria-live="polite"></p>
    <p class="say" id="say" aria-live="polite"></p>
    <div class="opts hidden" id="opts"></div>
    <div class="guide hidden" id="guide"></div>
    <form class="typed" id="typed"><input id="typedIn" placeholder="${T[lang].type}" aria-label="${T[lang].type}"><button type="submit">${T[lang].send}</button></form>
    <div class="keys">
      <button class="go" data-cmd="next">${T[lang].ok}</button><button data-cmd="redo">${T[lang].redo}</button>
      <button data-cmd="skip">${T[lang].skip}</button><button data-cmd="stop">${T[lang].stop}</button>
    </div>
    <p class="foot">${T[lang].foot} · <button class="forget" id="forget" type="button">${T[lang].forget}</button> · <button class="forget" id="openPdf" type="button">${T[lang].openPdf}</button></p>
  </section>`;
  const $ = (s) => root.querySelector(s);
  const panel = $('.panel');

  function mount() { if (!host.isConnected) document.documentElement.appendChild(host); }
  mount();

  // ---------- page marks ----------
  function badge(field, text, color) {
    const old = field.el.parentElement?.querySelector?.(':scope > [data-mahiti-badge]');
    if (old) old.remove();
    const b = document.createElement('span');
    b.setAttribute('data-mahiti-badge', '');
    b.setAttribute('data-mahiti-ui', '');
    b.innerHTML = color === '#2f5bff' ? `${CHECK_SVG} ` : '';
    b.append(text);
    b.style.cssText = `margin-left:10px;font:700 11px Manrope,system-ui,sans-serif;color:${color};`;
    const anchor = field.group ? field.group[field.group.length - 1].closest('label') ?? field.group[field.group.length - 1] : field.el;
    anchor.insertAdjacentElement('afterend', b);
  }
  function highlight(field, on) {
    const el = field.el;
    if (on) { el.style.outline = '3px solid rgba(47,91,255,.35)'; el.style.outlineOffset = '1px'; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    else { el.style.outline = ''; el.style.outlineOffset = ''; }
  }

  // ---------- speech ----------
  // Voice: Mahiti's own VerbX voice through the local server when it has a
  // key (same voice as the app), the browser's voice otherwise.
  let serverVoice = null; // null = not checked yet
  let audioEl = null;
  let speakToken = 0;
  const SERVER = 'http://localhost:3000';
  const onOurServer = location.origin === SERVER || (!inExtension && scriptSrc && scriptSrc.startsWith(location.origin));

  async function checkServerVoice() {
    if (serverVoice !== null) return serverVoice;
    if (new URLSearchParams(location.search).has('browservoice')) { serverVoice = false; return false; }
    try {
      if (inExtension) {
        const h = await chrome.runtime.sendMessage({ type: 'health' });
        serverVoice = Boolean(h?.speech);
      } else if (onOurServer) {
        serverVoice = Boolean((await (await fetch('/api/health')).json()).speech);
      } else serverVoice = false;
    } catch { serverVoice = false; }
    return serverVoice;
  }

  async function serverAudio(text) {
    const tl = lang === 'kn' ? 'kn' : 'en';
    if (inExtension) {
      const r = await chrome.runtime.sendMessage({ type: 'tts', text, lang: tl });
      if (!r?.b64) throw new Error('no audio');
      return `data:${r.type || 'audio/mpeg'};base64,${r.b64}`;
    }
    const res = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang: tl }) });
    if (!res.ok) throw new Error(String(res.status));
    return URL.createObjectURL(await res.blob());
  }

  async function speak(text, then) {
    $('#say').textContent = text;
    const token = ++speakToken;
    stopVoice();
    panel.classList.add('speaking');
    const end = () => { if (token !== speakToken) return; panel.classList.remove('speaking'); then?.(); };
    if (await checkServerVoice()) {
      try {
        const src = await serverAudio(text);
        if (token !== speakToken) return;
        audioEl = new Audio(src);
        await new Promise((resolve, reject) => { audioEl.onended = resolve; audioEl.onerror = reject; audioEl.play().catch(reject); });
        if (src.startsWith('blob:')) URL.revokeObjectURL(src);
        end();
        return;
      } catch { if (token !== speakToken) return; /* fall back to the browser voice */ }
    }
    browserSpeak(text, end);
  }

  function browserSpeak(text, end) {
    if (!('speechSynthesis' in window)) { end(); return; }
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => x.lang.toLowerCase().startsWith(lang === 'kn' ? 'kn' : 'en'));
    if (!v) { end(); return; }
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v; u.lang = v.lang; u.rate = 0.95;
      // Chrome can drop an utterance mid-sentence if nothing holds on to it.
      window.__mahitiUtterance = u;
      u.onend = end; u.onerror = end;
      speechSynthesis.speak(u);
    } catch { end(); }
  }

  function stopVoice() {
    if (audioEl) { try { audioEl.pause(); } catch { /* ignore */ } audioEl = null; }
    try { speechSynthesis.cancel(); } catch { /* ignore */ }
  }

  // Bluetooth headsets sleep between sentences and swallow the first word;
  // a near-silent tone keeps them awake while the helper is open.
  let keepAwake = null;
  function wakeAudio(on) {
    try {
      if (on && !keepAwake) {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0.0008;
        osc.frequency.value = 20;
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        keepAwake = ctx;
      } else if (!on && keepAwake) { keepAwake.close(); keepAwake = null; }
    } catch { /* optional */ }
  }

  function listen() {
    if (!SR || !st.running) return;
    try { st.rec?.abort(); } catch { /* ignore */ }
    const rec = new SR();
    rec.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    rec.interimResults = true;
    rec.maxAlternatives = 4;
    let got = '';
    let alts = [];
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const r = e.results[i];
        if (r.isFinal) { got += r[0].transcript; alts = Array.from(r).map((a) => a.transcript.trim()); } else interim += r[0].transcript;
      }
      $('#live').textContent = (got + interim).trim();
    };
    rec.onend = () => {
      if (st.rec !== rec) return; // an older session stopped by a button
      panel.classList.remove('listening');
      $('#talkLabel').textContent = T[lang].speak;
      st.rec = null;
      if (rec._aborted) return;
      if (got.trim()) onAnswer(bestHeard(got.trim(), alts));
    };
    rec.onerror = (e) => {
      panel.classList.remove('listening');
      $('#talkLabel').textContent = T[lang].speak;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') $('#say').textContent = T[lang].noMic;
    };
    st.rec = rec;
    $('#live').textContent = '';
    panel.classList.add('listening');
    $('#talkLabel').textContent = T[lang].listening;
    try { rec.start(); } catch { panel.classList.remove('listening'); $('#talkLabel').textContent = T[lang].speak; }
  }
  // Prefer the recogniser's guess that fits what was asked: a command when
  // confirming, an option when choosing.
  function bestHeard(first, alts) {
    if (alts.length < 2) return first;
    const f = current();
    const fits = (t) => (st.phase === 'confirm' ? Boolean(kit.panelCommand(t)) : f?.options ? Boolean(kit.matchOption(t, f.options)) : false);
    if (fits(first)) return first;
    return alts.find(fits) ?? first;
  }

  function stopListening() {
    if (!st.rec) return;
    const rec = st.rec;
    rec._aborted = true;
    st.rec = null;
    panel.classList.remove('listening');
    $('#talkLabel').textContent = T[lang].speak;
    try { rec.abort(); } catch { /* ignore */ }
  }
  const sayThenListen = (text) => speak(text, listen);

  // ---------- the walk through the form ----------
  async function start() {
    if (!kit) kit = await import(`${base}lib/formkit.js`);
    st.running = true;
    wakeAudio(true);
    panel.classList.remove('hidden');
    $('.fab').classList.add('hidden');
    st.profile = await loadProfile();
    if (looksLikeStatusPage() && !st.guided) { st.guided = true; return startWatch(); }
    if (looksLikeSchemePage() && !st.guided) { st.guided = true; return startGuide(); }
    startForm();
  }

  function startForm() {
    st.guiding = false;
    panel.classList.remove('guiding');
    point([]);
    st.fields = kit.readForm(document);
    st.i = 0;
    st.phase = 'answer';
    if (!st.fields.length) { $('#question').textContent = ''; speak(tr('none')); return; }
    ask();
  }

  function progress() {
    const n = st.fields.length;
    $('#count').textContent = tr('field', { i: Math.min(st.i + 1, n), n });
    $('#bar').innerHTML = st.fields.map((_, k) => `<span class="${k <= st.i ? 'on' : ''}"></span>`).join('');
  }

  function current() { return st.fields[st.i]; }

  function ask() {
    const f = current();
    if (!f) return finish();
    progress();
    st.fields.forEach((x) => highlight(x, false));
    highlight(f, true);
    $('#card').classList.add('hidden');
    const label = kit.labelFor(f.label, lang) || f.label;
    if (['captcha', 'otp', 'password'].includes(f.kind)) {
      badge(f, T[lang].badgeSkip, '#b45309');
      $('#question').textContent = label;
      speak(tr(f.kind === 'otp' ? 'otp' : 'captcha'), () => { st.i += 1; ask(); });
      return;
    }
    if (f.kind === 'file') {
      badge(f, T[lang].badgeSkip, '#b45309');
      $('#question').textContent = label;
      speak(tr('file'), () => { st.i += 1; ask(); });
      return;
    }
    st.phase = 'answer';
    if (sensitiveField(f)) {
      trySensitive(f).then((handled) => { if (!handled) askPlain(f, label); });
      return;
    }
    askPlain(f, label);
  }

  function askPlain(f, label) {
    const pre = prefillFor(f);
    if (pre) {
      $('#question').textContent = label;
      return fill(f, pre, { remembered: true });
    }
    let q = tr('ask', { label });
    const opts = (f.options ?? []).filter((o) => o.text && !/^(-+|select|choose)/i.test(o.text.trim()));
    if (f.kind === 'select' && opts.length && opts.length <= 6) q = tr('askSelect', { label, opts: opts.map((o) => kit.labelFor(o.text, lang)).join(', ') });
    if (f.kind === 'radio') q = tr('askRadio', { label, opts: opts.map((o) => kit.labelFor(o.text, lang)).join(', ') });
    $('#question').textContent = q;
    panel.classList.remove('confirming');
    $('#live').textContent = '';
    // Choices are buttons as well as words.
    const box = $('#opts');
    box.innerHTML = '';
    const tappable = f.kind === 'radio' || (f.kind === 'select' && opts.length <= 8);
    box.classList.toggle('hidden', !tappable || !opts.length);
    if (tappable) {
      for (const o of opts) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = kit.labelFor(o.text, lang) || o.text;
        b.addEventListener('click', () => { stopListening(); stopVoice(); fill(current(), o.text); });
        box.appendChild(b);
      }
    }
    sayThenListen(q);
  }

  // A saved answer (with consent) or the scheme chosen in the guide.
  function prefillFor(f) {
    if (f.kind === 'select' && st.bestScheme && /scheme|ಯೋಜನೆ|योजना/i.test(f.label)) return st.bestScheme.name;
    const key = profileKey(f);
    let v = st.profile?.consent ? st.profile.values?.[key] : undefined;
    // Nothing remembered here: use what the Mahiti app sent with the intent.
    if ((v === undefined || v === null || v === '') && key && st.intent?.profile) v = st.intent.profile[key];
    if (v === undefined || v === null || v === '') return null;
    if (key === 'category') return CAT_LABEL[v] ?? v;
    if (key === 'level') return LEVEL_LABEL[v] ?? v;
    if (key === 'gender') return v === 'female' ? 'Female' : v === 'male' ? 'Male' : v;
    return String(v);
  }

  function remember(f) {
    if (!st.profile?.consent) return;
    const key = profileKey(f);
    if (!key || key === 'category' || key === 'level' || key === 'gender') return;
    // Save the words ("Tumakuru"), not a site's internal code, so another portal can match them.
    const v = f.kind === 'radio' ? null : f.kind === 'select' ? f.el.selectedOptions?.[0]?.textContent?.trim() : f.el.value;
    if (!v) return;
    st.profile.values = { ...st.profile.values, [key]: key === 'income' ? Number(String(v).replace(/\D/g, '')) : v };
    saveProfile(st.profile);
  }

  function onAnswer(text) {
    if (st.phase === 'pin') return pinAnswer(text);
    if (st.guiding && guideAnswer(text) !== false) return;
    const cmd = kit.panelCommand(text);
    if (cmd === 'stop') return stop();
    if (cmd === 'back') { st.i = Math.max(0, st.i - 1); return ask(); }
    if (cmd === 'skip') { st.i += 1; return ask(); }
    if (st.phase === 'confirm') {
      if (cmd === 'next') { remember(current()); st.i += 1; return ask(); }
      if (cmd === 'redo') { clear(current()); st.phase = 'answer'; return ask(); }
      // Anything else during confirm is a new answer for the same field.
    }
    // "ಸರಿ" / "yes" is not a name or an address: ask for the answer again,
    // unless the field really has such an option.
    const f = current();
    if ((cmd === 'next' || cmd === 'redo') && !(f.options && kit.matchOption(text, f.options))) {
      return sayThenListen(tr('needAnswer', { label: kit.labelFor(f.label, lang) || f.label }));
    }
    fill(f, text);
  }

  function clear(f) {
    if (f.kind === 'radio') return;
    kit.setValue(f.el, '');
  }

  function fill(f, text, { remembered = false } = {}) {
    let shown;
    let english = null;
    if (f.kind === 'select' || f.kind === 'radio') {
      const hit = kit.matchOption(text, f.options);
      if (!hit) return sayThenListen(tr('notMatched'));
      if (f.kind === 'select') kit.setValue(f.el, hit.value); else kit.check(hit.el);
      shown = kit.labelFor(hit.text, 'en');
    } else {
      const value = kit.valueFor(f.kind, text, { english: f.english });
      if (!value) return sayThenListen(tr('notMatched'));
      kit.setValue(f.el, f.kind === 'aadhaar' ? value.replace(/\s/g, '') : value);
      shown = value;
      if (f.english && kit.hasIndic(text)) english = value;
    }
    badge(f, T[lang].badgeFilled, '#2f5bff');
    $('#card').classList.remove('hidden');
    $('#heard').textContent = f.kind === 'aadhaar' ? '•••• •••• ' + String(shown).slice(-4) : text;
    $('#hr').classList.toggle('hidden', !english);
    $('#enRow').classList.toggle('hidden', !english);
    $('#enVal').textContent = english ?? '';
    st.phase = 'confirm';
    panel.classList.add('confirming');
    $('#opts').classList.add('hidden');
    sayThenListen(tr(remembered ? 'remembered' : 'filled', { v: kit.readBack(f.kind, shown) }));
  }

  function finish() {
    st.running = false;
    st.fields.forEach((x) => highlight(x, false));
    $('#count').textContent = '';
    $('#question').innerHTML = CHECK_SVG;
    const sub = kit.findSubmit(document);
    if (sub) {
      sub.style.outline = '2px dashed #2f5bff';
      sub.style.outlineOffset = '4px';
      sub.scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (!sub.parentElement.querySelector('[data-mahiti-submit]')) {
        const note = document.createElement('span');
        note.setAttribute('data-mahiti-submit', '');
        note.setAttribute('data-mahiti-ui', '');
        note.textContent = T[lang].submitNote;
        note.style.cssText = 'margin-left:12px;font:700 12px Manrope,system-ui,sans-serif;color:#2f5bff;';
        sub.insertAdjacentElement('afterend', note);
      }
    }
    speak(tr('done'));
    ping();
  }

  function stop() {
    st.running = false;
    stopListening();
    stopVoice();
    st.fields.forEach((x) => highlight(x, false));
    speak(tr('stopped'));
  }

  // Counts one filled form for the impact strip. No personal data.
  function ping() {
    if (navigator.webdriver) return; // automated checks are not real use
    const filled = st.fields.length;
    const body = JSON.stringify({ event: 'form_filled', fields: filled });
    try {
      if (inExtension) chrome.runtime.sendMessage({ type: 'stat', body });
      else fetch('/api/stat', { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => {});
    } catch { /* stats are optional */ }
  }



  // ---------- Mahiti Watch: follow up after the person has applied ----------

  function looksLikeStatusPage() {
    const t = document.body.innerText.slice(0, 20000);
    return /application status|status of (your )?application|track (your )?application|ಅರ್ಜಿಯ ಸ್ಥಿತಿ/i.test(t) && /gsc|application (no|number|id)|acknowledg|ಅರ್ಜಿ ಸಂಖ್ಯೆ/i.test(t);
  }

  function statusLines() {
    const out = [];
    for (const el of document.querySelectorAll('tr, p, li, dd, dt, div')) {
      if (el.closest('[data-mahiti-ui]')) continue;
      if (el.tagName === 'DIV' && el.querySelector('div, p, table, tr, li')) continue;
      const line = (el.innerText || '').replace(/\n+/g, '\t').trim();
      if (line && line.length < 200) out.push({ el, line });
    }
    return out;
  }

  async function sakalaRules() {
    if (inExtension) return chrome.runtime.sendMessage({ type: 'sakala' });
    return (await fetch('/api/sakala')).json();
  }

  function todayIso() { const fake = new URLSearchParams(location.search).get('today'); if (/^\d{4}-\d{2}-\d{2}$/.test(fake ?? '') && /\/demo\//.test(location.pathname)) return fake; const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

  function lightLines(ls, keys) {
    for (const el of lit) { el.style.background = ''; el.style.outline = ''; }
    lit = [];
    for (const k of keys) {
      const hit = ls.find((x) => x.line.replace(/[  ]+/g, ' ').trim() === st.watch.s.labels[k]);
      if (!hit) continue;
      hit.el.style.background = 'rgba(47,91,255,.12)';
      hit.el.style.outline = '2px solid rgba(47,91,255,.55)';
      lit.push(hit.el);
    }
    lit[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  async function startWatch() {
    st.guiding = true;
    panel.classList.add('guiding');
    $('#question').textContent = T[lang].watchReading;
    $('#count').textContent = '';
    $('#bar').innerHTML = '';
    const ls = statusLines();
    const s = kit.readStatus(ls.map((x) => x.line));
    let rules = null;
    try { rules = await sakalaRules(); } catch { rules = null; }
    const factId = kit.sakalaService(s.service ?? document.body.innerText.slice(0, 3000));
    const fact = factId ? rules?.facts?.[factId] : null;
    const days = s.timeLimit ?? (fact ? Number(fact.value) : null);
    const today = todayIso();
    const due = s.appliedOn && days ? kit.addWorkingDays(s.appliedOn, days) : null;
    const late = due ? kit.workingDaysLate(due, today) : 0;
    const owed = late ? kit.sakalaCompensation(late, rules?.facts?.sakala_compensation_scale?.value) : 0;
    const SERVICE_KN = { sakala_income_certificate_days: 'ಆದಾಯ ಪ್ರಮಾಣ ಪತ್ರ', sakala_caste_certificate_days: 'ಜಾತಿ ಪ್ರಮಾಣ ಪತ್ರ', sakala_ration_modification_days: 'ಪಡಿತರ ಚೀಟಿ ತಿದ್ದುಪಡಿ', sakala_pension_days: 'ಪಿಂಚಣಿ' };
    const service = (lang === 'kn' && SERVICE_KN[factId]) || s.service || (lang === 'kn' ? 'ಸೇವೆ' : 'service');
    st.watch = { s, days, due, late, owed, service, today };
    const fmt = (iso) => khDate(iso);

    const g = $('#guide');
    g.innerHTML = '';
    g.classList.remove('hidden');
    const box = document.createElement('div');
    box.className = 'watch';
    const row = (k, v, cls = '') => { const a = document.createElement('span'); a.className = 'k'; a.textContent = k; const b = document.createElement('span'); b.className = cls; b.textContent = v; box.append(a, b); };
    row(T[lang].wService, service);
    if (s.appliedOn) row(T[lang].wApplied, fmt(s.appliedOn));
    if (due) row(T[lang].wDue, `${fmt(due)} (${days} ${T[lang].wDays})`);
    if (s.status === 'pending' && late) { row(T[lang].wLate, `${late} ${T[lang].wDays}`, 'late'); row(T[lang].wOwed, `₹${owed}`, 'owed'); }
    if (s.gsc) row('GSC', s.gsc);
    g.appendChild(box);

    const items = [];
    if (s.status === 'rejected') {
      items.push({ text: tr('watchRejected', { service }), keys: ['status', 'reason'] });
    } else if (s.status === 'done') {
      items.push({ text: tr('watchDone'), keys: ['status'] });
    } else if (!due) {
      items.push({ text: tr('watchUnknown'), keys: ['status'] });
    } else if (late > 0) {
      items.push({ text: tr('watchLate', { service, late, days, due: fmt(due) }), keys: ['status', 'appliedOn'] });
      items.push({ text: tr('watchMoney', { amount: owed }), keys: ['timeLimit', 'gsc'] });
    } else {
      items.push({ text: tr('watchOnTime', { service, due: fmt(due) }), keys: ['appliedOn'] });
    }
    const go = (i) => {
      if (i >= items.length) {
        const canWrite = (s.status === 'pending' && late > 0) || s.status === 'rejected';
        if (!canWrite) { lightLines(ls, []); return; }
        const q = s.status === 'rejected' ? '' : tr('watchAsk');
        if (q) $('#question').textContent = q;
        showChoices([
          { key: 'write', label: T[lang].writeBtn, words: ['ಹೌದು', 'ಸರಿ', 'ಬರೆ', 'yes', 'ok', 'write', 'हाँ'] },
          { key: 'no', label: T[lang].noThanks, words: ['ಬೇಡ', 'ಇಲ್ಲ', 'no', 'नहीं'] },
        ], (c) => { lightLines(ls, []); if (c.key === 'write') writeLetters(); else stop(); });
        if (q) sayThenListen(q); else listen();
        return;
      }
      lightLines(ls, items[i].keys);
      $('#question').textContent = items[i].text;
      speak(items[i].text, () => go(i + 1));
    };
    go(0);
  }

  function letterTexts() {
    const w = st.watch;
    const s = w.s;
    const gsc = s.gsc ?? '________________';
    const applied = s.appliedOn ? khDate(s.appliedOn) : '________';
    const dueTxt = w.due ? khDate(w.due) : '________';
    const office = (document.body.innerText.match(/Office[\t:]\s*([^\n]+)/i) ?? [])[1]?.trim() ?? '________';
    const name = (document.body.innerText.match(/Applicant(?: name)?[\t:]\s*([^\n]+)/i) ?? [])[1]?.trim() ?? '________';
    const today = khDate(w.today);
    if (s.status === 'rejected') {
      return [{ title: T[lang].appealTitle, file: 'sakala-appeal', text: lang === 'kn'
        ? `ಇವರಿಗೆ: ಸಕಾಲ ಮೇಲ್ಮನವಿ ಪ್ರಾಧಿಕಾರಿ, ${office}\n\nವಿಷಯ: ${w.service} ಅರ್ಜಿ ತಿರಸ್ಕಾರದ ವಿರುದ್ಧ ಮೇಲ್ಮನವಿ (ಕರ್ನಾಟಕ ಸಕಾಲ ಸೇವೆಗಳ ಅಧಿನಿಯಮ, 2011)\nಜಿಎಸ್‌ಸಿ ಸಂಖ್ಯೆ: ${gsc}\n\nನಾನು ${applied} ರಂದು ${w.service} ಗಾಗಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ್ದೆ. ಅದನ್ನು ತಿರಸ್ಕರಿಸಲಾಗಿದೆ. ತಿರಸ್ಕಾರದ ಕಾರಣ ಸರಿಯಿಲ್ಲ ಎಂದು ನಾನು ನಂಬುತ್ತೇನೆ. ಅರ್ಜಿಯನ್ನು ಮರುಪರಿಶೀಲಿಸಿ, ಸೇವೆ ನೀಡಲು ಮತ್ತು ಅಧಿನಿಯಮದಂತೆ ಪರಿಹಾರ ನೀಡಲು ಕೋರುತ್ತೇನೆ.\n\nಹೆಸರು: ${name}\nದಿನಾಂಕ: ${today}\nಸಹಿ: ________`
        : `To: The Sakala Appellate Authority, ${office}\n\nSubject: Appeal against rejection of my ${w.service} application (Karnataka Sakala Services Act, 2011)\nGSC number: ${gsc}\n\nI applied for ${w.service} on ${applied}. It has been rejected. I believe the reason for rejection is not correct. I request that the application be reviewed, the service be provided, and compensation be paid as per the Act.\n\nName: ${name}\nDate: ${today}\nSignature: ________` }];
    }
    const claim = lang === 'kn'
      ? `ಇವರಿಗೆ: ಸಕ್ಷಮ ಅಧಿಕಾರಿ (ಸಕಾಲ), ${office}\n\nವಿಷಯ: ಸೇವೆ ವಿಳಂಬಕ್ಕೆ ಪರಿಹಾರ ಕೋರಿ ಅರ್ಜಿ (ಕರ್ನಾಟಕ ಸಕಾಲ ಸೇವೆಗಳ ಅಧಿನಿಯಮ, 2011)\nಜಿಎಸ್‌ಸಿ ಸಂಖ್ಯೆ: ${gsc}\n\nನಾನು ${applied} ರಂದು ${w.service} ಗಾಗಿ ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ್ದೆ. ಸಕಾಲ ಕಾಲಮಿತಿ ${w.days} ಕೆಲಸದ ದಿನ; ಸೇವೆ ${dueTxt} ರೊಳಗೆ ಸಿಗಬೇಕಿತ್ತು. ${today} ರಂದು ಅದು ${w.late} ಕೆಲಸದ ದಿನ ತಡವಾಗಿದೆ. ಅಧಿನಿಯಮದಂತೆ ವಿಳಂಬಕ್ಕೆ ಪರಿಹಾರ ಮತ್ತು ಶೀಘ್ರ ಸೇವೆ ನೀಡಲು ಕೋರುತ್ತೇನೆ.\n\nಹೆಸರು: ${name}\nದಿನಾಂಕ: ${today}\nಸಹಿ: ________`
      : `To: The Competent Officer (Sakala), ${office}\n\nSubject: Claim for compensation for delay in service (Karnataka Sakala Services Act, 2011)\nGSC number: ${gsc}\n\nI applied for ${w.service} on ${applied}. The Sakala time limit is ${w.days} working days, so the service was due by ${dueTxt}. As of ${today} it is ${w.late} working days late. I request compensation for the delay as per the Act, and the service at the earliest.\n\nName: ${name}\nDate: ${today}\nSignature: ________`;
    const rti = lang === 'kn'
      ? `ಇವರಿಗೆ: ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ, ${office}\n\nವಿಷಯ: ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005 ರ ಪ್ರಕರಣ 6(1) ರ ಅಡಿಯಲ್ಲಿ ಅರ್ಜಿ\n\nಜಿಎಸ್‌ಸಿ ಸಂಖ್ಯೆ ${gsc} ಇರುವ ನನ್ನ ${w.service} ಅರ್ಜಿಗೆ ಸಂಬಂಧಿಸಿದಂತೆ:\n1) ಅರ್ಜಿಯ ಈಗಿನ ಸ್ಥಿತಿ ಮತ್ತು ಕಡತ ಟಿಪ್ಪಣಿಗಳ ಪ್ರತಿ.\n2) ಸಕಾಲ ಕಾಲಮಿತಿ ಮೀರಿದ ವಿಳಂಬಕ್ಕೆ ದಾಖಲಿಸಿರುವ ಕಾರಣಗಳು.\n3) ಅರ್ಜಿ ಈಗ ಬಾಕಿ ಇರುವ ಅಧಿಕಾರಿಯ ಹೆಸರು ಮತ್ತು ಹುದ್ದೆ.\n4) ವಿಳಂಬಕ್ಕೆ ಸಕಾಲ ಅಧಿನಿಯಮದಡಿ ಕೈಗೊಂಡ ಕ್ರಮ.\n\nಹೆಸರು: ${name}\nದಿನಾಂಕ: ${today}\nಸಹಿ: ________`
      : `To: The Public Information Officer, ${office}\n\nSubject: Application under Section 6(1) of the Right to Information Act, 2005\n\nAbout my ${w.service} application, GSC number ${gsc}:\n1) The present status of the application and copies of the file notings.\n2) The reasons recorded for the delay beyond the Sakala time limit.\n3) The name and designation of the officer with whom it is now pending.\n4) The action taken under the Sakala Act for the delay.\n\nName: ${name}\nDate: ${today}\nSignature: ________`;
    return [{ title: T[lang].claimTitle, file: 'sakala-compensation-claim', text: claim }, { title: T[lang].rtiTitle, file: 'rti-delay', text: rti }];
  }

  function writeLetters() {
    // The demo journey's last tick (same-site pages share localStorage).
    try { const k = 'mahiti.demo.ticks.v1'; const t = JSON.parse(localStorage.getItem(k) || 'null'); if (t && !t.followup) { t.followup = Date.now(); localStorage.setItem(k, JSON.stringify(t)); window.dispatchEvent(new Event('mahiti-ticks')); } } catch { /* not the demo */ }
    const g = $('#guide');
    const call = document.createElement('p');
    call.className = 'foot';
    call.innerHTML = 'Questions later? Call <a href="tel:+918065393623">080 6539 3623</a> · ಪ್ರಶ್ನೆ ಇದ್ದರೆ ಕರೆ ಮಾಡಿ';
    const warn = document.createElement('p');
    warn.className = 'warn';
    warn.textContent = T[lang].watchWarn;
    g.appendChild(warn);
    g.appendChild(call);
    for (const L of letterTexts()) {
      const card = document.createElement('div');
      card.className = 'letter';
      const b = document.createElement('b'); b.textContent = L.title;
      const pre = document.createElement('pre'); pre.textContent = L.text;
      const row = document.createElement('div'); row.className = 'row2';
      const copyB = document.createElement('button'); copyB.type = 'button'; copyB.textContent = T[lang].copy;
      copyB.addEventListener('click', async () => { try { await navigator.clipboard.writeText(L.text); copyB.textContent = T[lang].copied; } catch { /* ignore */ } });
      const dl = document.createElement('button'); dl.type = 'button'; dl.textContent = T[lang].download;
      dl.addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([L.text], { type: 'text/plain;charset=utf-8' })); a.download = `${L.file}.txt`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); });
      row.append(copyB, dl);
      card.append(b, pre, row);
      g.appendChild(card);
    }
    $('#question').textContent = T[lang].lettersReady;
    speak(`${tr('lettersReady')} ${tr('watchWarn')}`);
  }


  // ---------- sensitive fields from the encrypted profile ----------
  // Aadhaar, bank account and ration card numbers stay encrypted in the
  // Mahiti Profile. On such a field Mahiti asks for the PIN, then reads
  // back only the last 4 digits and fills after a yes. (Same-origin pages
  // only for now; the installed extension asks the person to type it.)
  let vaultMod = null;
  let vaultApi = null;
  function sensitiveField(f) {
    const l = `${f.label} ${f.el?.name ?? ''}`.toLowerCase();
    if (f.kind === 'aadhaar') return 'aadhaar';
    if (/account (no|number)|bank account|ಖಾತೆ ಸಂಖ್ಯೆ/.test(l) && !/linked|\?/.test(l)) return 'bank_account';
    if (/ration card (no|number)|ಪಡಿತರ ಚೀಟಿ ಸಂಖ್ಯೆ/.test(l)) return 'ration_card';
    return null;
  }
  async function getVault() {
    if (inExtension) return null;
    try {
      if (!vaultMod) vaultMod = await import('/profile/vault.js');
      if (!vaultApi) vaultApi = vaultMod.createVault(vaultMod.indexedStore());
      return (await vaultApi.people()).length ? vaultApi : null;
    } catch { return null; }
  }
  const WHAT = (key) => T[lang][{ aadhaar: 'aadhaarWord', bank_account: 'accountWord', ration_card: 'rationWord' }[key]];
  async function trySensitive(f) {
    const key = sensitiveField(f);
    if (!key) return false;
    const v = await getVault();
    if (!v) return false;
    if (v.isUnlocked()) return offerSensitive(f, key);
    st.phase = 'pin';
    st.pinFor = { f, key };
    $('#typedIn').type = 'password';
    $('#typedIn').inputMode = 'numeric';
    $('#question').textContent = tr('askPin', { what: WHAT(key) });
    sayThenListen(tr('askPin', { what: WHAT(key) }));
    return true;
  }
  async function offerSensitive(f, key) {
    let value = null;
    try { value = await vaultApi.get(key); } catch { value = null; }
    if (!value) { st.phase = 'answer'; return false; }
    const last4 = String(value).replace(/\D/g, '').slice(-4) || String(value).slice(-4);
    const q = tr('offerLast4', { what: WHAT(key), last4 });
    $('#question').textContent = q;
    showChoices([
      { key: 'yes', label: T[lang].saveYes.split(',')[0], words: ['ಹೌದು', 'ಸರಿ', 'ಹಾಕಿ', 'yes', 'ok', 'हाँ'] },
      { key: 'no', label: T[lang].noThanks, words: ['ಬೇಡ', 'ಇಲ್ಲ', 'no', 'नहीं'] },
    ], (c) => {
      st.guiding = false;
      if (c.key === 'yes') { kit.setValue(f.el, String(value).replace(/\s/g, '')); badge(f, T[lang].badgeFilled, '#2f5bff'); }
      st.i += 1; ask();
    });
    st.guiding = true; // so the yes/no is read by the choice handler
    sayThenListen(q);
    return true;
  }
  async function pinAnswer(text) {
    const cmd = kit.panelCommand(text);
    const restore = () => { $('#typedIn').type = 'text'; $('#typedIn').inputMode = ''; };
    if (cmd === 'skip' || cmd === 'stop') { restore(); st.phase = 'answer'; if (cmd === 'stop') return stop(); st.i += 1; return ask(); }
    const pin = kit.asciiDigits(text).replace(/\D/g, '');
    for (const p of await vaultApi.people()) {
      try { await vaultApi.unlock(p.id, pin); restore(); return offerSensitive(st.pinFor.f, st.pinFor.key); } catch { /* try the next person */ }
    }
    sayThenListen(tr('badPin'));
  }

  // ---------- page-aware guide ----------
  // On a page that lists schemes, Mahiti first explains the page (pointing
  // at each line it reads), checks eligibility by voice, lists the
  // documents to keep ready, and only then fills the form.

  const PROFILE_KEY = 'mahiti.profile.v1';
  async function loadProfile() {
    try {
      if (inExtension) return (await chrome.storage.local.get(PROFILE_KEY))[PROFILE_KEY] ?? null;
      return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
    } catch { return null; }
  }
  async function saveProfile(p) {
    try {
      if (inExtension) await chrome.storage.local.set({ [PROFILE_KEY]: p });
      else localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    } catch { /* storage blocked: keep in memory only */ }
  }
  async function forgetProfile() {
    try {
      if (inExtension) await chrome.storage.local.remove(PROFILE_KEY);
      else localStorage.removeItem(PROFILE_KEY);
    } catch { /* ignore */ }
    st.profile = null;
  }

  // Which saved answer a form field asks for.
  function profileKey(f) {
    const l = `${f.label} ${f.el?.name ?? ''}`.toLowerCase();
    if (/father|mother|guardian|husband|ತಂದೆ|ತಾಯಿ|पिता|माता/.test(l)) return null;
    if (/village|ಗ್ರಾಮ|ಹಳ್ಳಿ|गाँव|गांव/.test(l)) return 'village';
    if (/name|ಹೆಸರು|नाम/.test(l)) return 'name';
    if (/gender|sex|ಲಿಂಗ|लिंग/.test(l)) return 'gender';
    if (/category|caste|ವರ್ಗ|ಜಾತಿ|श्रेणी|जाति/.test(l)) return 'category';
    if (/course|class|ತರಗತಿ|ಕೋರ್ಸ್|कक्षा/.test(l)) return 'level';
    if (/income|ಆದಾಯ|आय/.test(l)) return 'income';
    if (/district|ಜಿಲ್ಲೆ|जिला|ज़िला/.test(l)) return 'district';
    if (/taluk|ತಾಲ್ಲೂಕು|तालुक/.test(l)) return 'taluk';
    return null;
  }
  const LEVEL_LABEL = { class9: 'Class 9', class10: 'Class 10', puc: 'PUC', degree: 'Degree', diploma: 'Diploma' };
  const CAT_LABEL = { sc: 'SC', st: 'ST', obc: 'OBC', general: 'General' };

  function looksLikeSchemePage() {
    const heads = [...document.querySelectorAll('h2, h3')].filter((h) => !h.closest('[data-mahiti-ui]'));
    return heads.length >= 2 && /who can apply|eligibility|ಯಾರು ಅರ್ಜಿ|ಅರ್ಹತೆ|पात्रता/i.test(document.body.innerText.slice(0, 30000));
  }

  // Visible text only, never form values; each block gets an id so the
  // guide can point at the exact line it is reading.
  function readBlocks() {
    const out = [];
    let n = 0;
    for (const el of document.querySelectorAll('h1, h2, h3, h4, p, li, dt, dd, td, th')) {
      if (el.closest('[data-mahiti-ui], form select, script, style, noscript')) continue;
      if (el.querySelector('input, select, textarea')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const text = (el.innerText || '').replace(/\s+/g, ' ').trim();
      if (!text || text.length < 2) continue;
      n += 1;
      const id = `b${n}`;
      el.setAttribute('data-mahiti-block', id);
      out.push({ id, tag: el.tagName.toLowerCase(), text: text.slice(0, 400) });
      if (out.length >= 220) break;
    }
    return out;
  }

  async function postPageRead(blocks) {
    if (inExtension) return chrome.runtime.sendMessage({ type: 'page-read', blocks });
    const res = await fetch('/api/page-read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ blocks }) });
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  }

  let lit = [];
  function point(ids) {
    for (const el of lit) { el.style.background = ''; el.style.outline = ''; }
    lit = [];
    for (const id of ids ?? []) {
      const el = document.querySelector(`[data-mahiti-block="${id}"]`);
      if (!el) continue;
      el.style.background = 'rgba(47,91,255,.12)';
      el.style.outline = '2px solid rgba(47,91,255,.55)';
      lit.push(el);
    }
    lit[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // Speak lines one after another, pointing at each line's source.
  function tour(items, then) {
    const next = (i) => {
      if (i >= items.length || !st.guiding) { point([]); then?.(); return; }
      point(items[i].src);
      speak(items[i].text, () => next(i + 1));
    };
    next(0);
  }

  function khDate(text) {
    const iso = kit.parseDate(text ?? '');
    if (!iso) return text;
    try { return new Intl.DateTimeFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)); } catch { return text; }
  }
  const schemeName = (sc) => (lang === 'kn' && sc.name_kn ? sc.name_kn : sc.name);

  function showChoices(choices, onPick) {
    st.phase = 'choose';
    st.choices = choices;
    st.onPick = onPick;
    const box = $('#opts');
    box.innerHTML = '';
    box.classList.remove('hidden');
    for (const c of choices) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.label;
      b.addEventListener('click', () => { stopListening(); stopVoice(); pick(c); });
      box.appendChild(b);
    }
  }
  function pick(c) {
    const fn = st.onPick;
    st.phase = 'guide';
    st.onPick = null;
    $('#opts').classList.add('hidden');
    fn?.(c);
  }

  function renderSchemes(results) {
    const g = $('#guide');
    g.innerHTML = '';
    g.classList.remove('hidden');
    for (const sc of st.page.schemes) {
      const r = results?.get(sc.name);
      const card = document.createElement('div');
      card.className = 'scheme';
      const tag = r ? (r.status === 'maybe' ? `<span class="tag maybe">${CHECK_SVG} ${lang === 'kn' ? 'ಅರ್ಹರಾಗಿರಬಹುದು' : 'may qualify'}</span>` : `<span class="tag no">${r.reasons.map((x) => T[lang][`why_${x}`]).join(', ')}</span>`) : '';
      const check = r?.unchecked?.length ? `<span class="tag check">${r.unchecked.join('; ')}</span>` : '';
      card.innerHTML = `<b></b><span class="meta"></span>${tag}${check ? `<br>${check}` : ''}`;
      card.querySelector('b').textContent = schemeName(sc);
      card.querySelector('.meta').textContent = [sc.amount, sc.deadline ? `${lang === 'kn' ? 'ಕೊನೆ' : 'Last date'}: ${khDate(sc.deadline)}` : ''].filter(Boolean).join(' · ');
      card.addEventListener('click', () => point(sc.source));
      g.appendChild(card);
    }
  }

  async function startGuide() {
    st.guiding = true;
    panel.classList.add('guiding');
    st.profile = await loadProfile();
    $('#question').textContent = T[lang].reading;
    $('#count').textContent = '';
    $('#bar').innerHTML = '';
    try {
      st.page = await postPageRead(readBlocks());
      if (!st.page?.schemes?.length) throw new Error('no schemes');
    } catch {
      st.guiding = false;
      speak(tr('readFail'), () => startForm());
      return;
    }
    const pg = st.page;
    const pname = lang === 'kn' && pg.portal?.name_kn ? pg.portal.name_kn : (pg.portal?.name || document.title);
    $('#question').textContent = pname;
    renderSchemes(null);
    const items = [{ text: tr('portalIs', { name: pname }), src: pg.portal?.source }, { text: tr('nSchemes', { n: pg.schemes.length }), src: [] }];
    for (const sc of pg.schemes.slice(0, 5)) items.push({ text: sc.deadline ? tr('schemeLine', { name: schemeName(sc), date: khDate(sc.deadline) }) : tr('schemeNoDate', { name: schemeName(sc) }), src: sc.source });
    tour(items, () => {
      $('#question').textContent = tr('askCheck');
      showChoices([
        { key: 'check', label: T[lang].checkBtn, words: ['ಹೌದು', 'ಸರಿ', 'ನೋಡೋಣ', 'yes', 'ok', 'check', 'ಅರ್ಹತೆ', 'हाँ'] },
        { key: 'fill', label: T[lang].fillBtn, words: ['ಅರ್ಜಿ', 'ತುಂಬಿಸಿ', 'fill', 'form', 'ಬೇಡ', 'no'] },
      ], (c) => (c.key === 'check' ? askEligibility() : startForm()));
      sayThenListen(tr('askCheck'));
    });
  }

  // Only the questions this page's schemes need; saved answers are reused
  // and never asked again.
  function askEligibility() {
    const a = { ...(st.profile?.values ?? {}) };
    if (a.income !== undefined) a.income = Number(a.income);
    const rules = st.page.schemes.map((sc) => sc.rules ?? kit.parseRules(sc.who));
    const need = {
      category: rules.some((r) => r.categories.length),
      level: rules.some((r) => r.levels.length),
      gender: rules.some((r) => r.gender),
      income: rules.some((r) => r.maxIncome),
      taxpayer: rules.some((r) => r.noTax),
    };
    const levelKeys = [...new Set(rules.flatMap((r) => r.levels))];
    const yes = (t) => /ಹೌದು|ಇದೆ|ಕಟ್ಟುತ್ತಾರೆ|yes|हाँ|हां/i.test(t) && !/ಇಲ್ಲ|no\b|नहीं/i.test(t);
    const no = (t) => /ಇಲ್ಲ|ಯಾರೂ|no\b|nobody|नहीं|कोई नहीं/i.test(t);
    const steps = [
      need.gender && { key: 'gender', q: 'qGender', choices: [{ key: 'female', label: T[lang].woman, match: (t) => /ಮಹಿಳೆ|ಹೆಣ್ಣು|ವಿದ್ಯಾರ್ಥಿನಿ|ಹುಡುಗಿ|woman|female|girl|महिला|लड़की/i.test(t) }, { key: 'male', label: T[lang].man, match: (t) => /ಪುರುಷ|ಗಂಡು|ಹುಡುಗ|\bman\b|\bmale\b|boy|पुरुष|लड़का/i.test(t) && !/female|woman|ಮಹಿಳೆ/i.test(t) }] },
      need.taxpayer && { key: 'taxpayer', q: 'qTax', choices: [{ key: true, label: T[lang].yesPay, match: yes }, { key: false, label: T[lang].noPay, match: no }] },
      need.category && { key: 'category', q: 'qCategory', choices: Object.keys(CAT_LABEL).map((k) => ({ key: k, label: k === 'general' ? T[lang].general : CAT_LABEL[k], match: (t) => kit.matchCategory(t) === k })) },
      need.level && { key: 'level', q: 'qLevel', choices: [...levelKeys.map((k) => ({ key: k, label: LEVEL_LABEL[k] ?? k, match: (t) => kit.matchLevel(t) === k })), { key: 'none', label: T[lang].neither, match: (t) => /ಇಲ್ಲ|ಯಾವುದೂ|none|neither|नहीं/i.test(t) }] },
      need.income && { key: 'income', q: 'qIncome', amount: true },
    ].filter(Boolean);
    const run = (i) => {
      if (i >= steps.length) { st.answers = a; return showResults(); }
      const stp = steps[i];
      if (a[stp.key] !== undefined && a[stp.key] !== null && !Number.isNaN(a[stp.key])) return run(i + 1);
      $('#question').textContent = tr(stp.q);
      if (stp.amount) {
        st.phase = 'income';
        st.onIncome = (v) => { a.income = v; run(i + 1); };
        $('#opts').classList.add('hidden');
      } else {
        showChoices(stp.choices, (c) => { a[stp.key] = c.key; run(i + 1); });
      }
      sayThenListen(tr(stp.q));
    };
    run(0);
  }

  function showResults() {
    const results = new Map();
    for (const sc of st.page.schemes) results.set(sc.name, kit.checkEligibility(sc.rules ?? kit.parseRules(sc.who), st.answers));
    renderSchemes(results);
    const maybe = st.page.schemes.filter((sc) => results.get(sc.name).status === 'maybe');
    const items = [];
    if (maybe.length) {
      items.push({ text: tr('maybeIntro', { names: maybe.map(schemeName).join(', ') }), src: maybe.flatMap((sc) => sc.source.slice(0, 2)) });
      for (const sc of maybe) for (const c of results.get(sc.name).unchecked) items.push({ text: tr('checkYourself', { c }), src: sc.source });
      const best = maybe[0];
      const docs = (best.documents_kn?.length && lang === 'kn' ? best.documents.map((d, k) => best.documents_kn[k] || d) : best.documents);
      if (docs.length) {
        const box = document.createElement('div');
        box.className = 'docs';
        box.innerHTML = `<b>${T[lang].docsTitle}</b>`;
        box.append(docs.join(' · '));
        $('#guide').prepend(box);
        items.push({ text: tr('docsFirst', { docs: docs.join(', ') }), src: best.source });
      }
      st.bestScheme = best;
    } else items.push({ text: tr('noneMaybe'), src: [] });
    $('#question').textContent = maybe.length ? maybe.map(schemeName).join(' · ') : '—';
    tour(items, () => askSave());
  }

  function askSave() {
    const go = () => {
      $('#question').textContent = tr('askFill');
      showChoices([
        { key: 'fill', label: T[lang].fillBtn, words: ['ಹೌದು', 'ಸರಿ', 'yes', 'ok', 'fill', 'ತುಂಬಿಸಿ', 'हाँ'] },
        { key: 'stop', label: T[lang].stop, words: ['ಬೇಡ', 'ಇಲ್ಲ', 'no', 'stop', 'ನಿಲ್ಲಿಸಿ', 'नहीं'] },
      ], (c) => (c.key === 'fill' ? startForm() : stop()));
      sayThenListen(tr('askFill'));
    };
    if (st.profile?.consent) { st.profile.values = { ...st.profile.values, ...st.answers }; saveProfile(st.profile); return go(); }
    $('#question').textContent = tr('askSave');
    showChoices([
      { key: 'yes', label: T[lang].saveYes, words: ['ಹೌದು', 'ಸರಿ', 'ಉಳಿಸಿ', 'yes', 'save', 'हाँ'] },
      { key: 'no', label: T[lang].saveNo, words: ['ಬೇಡ', 'ಇಲ್ಲ', 'no', 'नहीं'] },
    ], async (c) => {
      if (c.key === 'yes') { st.profile = { consent: true, values: { ...st.answers } }; await saveProfile(st.profile); }
      go();
    });
    sayThenListen(tr('askSave'));
  }

  function guideAnswer(text) {
    if (st.phase === 'income') {
      const v = kit.parseAmount(text);
      if (v === null) return sayThenListen(tr('notUnderstood'));
      const fn = st.onIncome; st.onIncome = null; st.phase = 'guide';
      return fn(v);
    }
    if (st.phase === 'choose') {
      const t = String(text).toLowerCase();
      const c = st.choices.find((x) => (x.match ? x.match(text) : x.words.some((w) => t.includes(w.toLowerCase()))));
      if (c) return pick(c);
      return sayThenListen(tr('notUnderstood'));
    }
    return false;
  }

  // ---------- wiring ----------
  $('.fab').addEventListener('click', start);
  // PDF Help opens in Mahiti's own viewer (never inside Chrome's). If the
  // page links to a PDF, that one is opened; otherwise the file picker.
  $('#openPdf').addEventListener('click', () => {
    const viewer = inExtension ? `${SERVER}/pdf/` : '/pdf/';
    const link = /\.pdf(\?|#|$)/i.test(location.href) ? location.href : [...document.querySelectorAll('a[href]')].map((a) => a.href).find((h) => /\.pdf(\?|#|$)/i.test(h));
    window.open(link ? `${viewer}?src=${encodeURIComponent(link)}` : viewer, '_blank', 'noopener');
  });
  $('#forget').addEventListener('click', async () => { await forgetProfile(); $('#say').textContent = T[lang].forgotten; speak(tr('forgotten')); });
  $('.close').addEventListener('click', () => { stop(); wakeAudio(false); panel.classList.add('hidden'); $('.fab').classList.remove('hidden'); });
  $('#talk').addEventListener('click', () => { if (!st.running) { start(); return; } if (panel.classList.contains('listening')) { stopListening(); panel.classList.remove('listening'); $('#talkLabel').textContent = T[lang].speak; return; } stopVoice(); panel.classList.remove('speaking'); listen(); });
  $('#orb').addEventListener('click', () => { stopVoice(); panel.classList.remove('speaking'); listen(); });
  root.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    stopListening(); stopVoice();
    const c = b.dataset.cmd;
    if (!st.running && c !== 'stop') { start(); return; }
    if (c === 'next') { if (current()) remember(current()); st.i += 1; ask(); } else if (c === 'redo') { if (current()) clear(current()); ask(); } else if (c === 'skip') { st.i += 1; ask(); } else stop();
  }));
  $('#typed').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#typedIn').value.trim();
    if (!v) return;
    $('#typedIn').value = '';
    stopListening(); stopVoice();
    if (!st.running) return;
    onAnswer(v);
  });

  // ---------- why the person came (intent sent by the Mahiti app) ----------
  // The app opens the official site with #mahiti=<base64 JSON>. We keep it
  // per site origin for 2 hours so it survives login and page changes,
  // and take the hash off the URL so the site is not confused.
  const INTENT_KEY = 'mahitiIntent';
  const RECENT_KEY = 'mahitiRecent';
  const INTENT_TTL = 2 * 60 * 60 * 1000;
  const chromeStore = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : null;
  const IT = {
    kn: { hello: 'ನೀವು {s} ಅರ್ಜಿ ಹಾಕಲು ಬಂದಿದ್ದೀರಿ. ಖಾತೆ ಮಾಡಲು ಮತ್ತು ಅರ್ಜಿ ತುಂಬಲು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ಕೊನೆಯಲ್ಲಿ ಸಲ್ಲಿಸು ಬಟನ್ ನೀವೇ ಒತ್ತಿ.', docs: 'ಇವು ಸಿದ್ಧ ಇಡಿ', fill: 'ಅರ್ಜಿ ತುಂಬಿಸಿ', notReady: 'ದಾಖಲೆ ಇಲ್ಲ, ಆಮೇಲೆ ಬರುತ್ತೇನೆ', later: 'ಸರಿ. ಈ ದಾಖಲೆಗಳನ್ನು ಸಿದ್ಧ ಮಾಡಿಕೊಳ್ಳಿ, ಯಾವಾಗ ಬೇಕಾದರೂ ಮತ್ತೆ ಬನ್ನಿ.' },
    hi: { hello: 'आप {s} के लिए आवेदन करने आए हैं। मैं खाता बनाने और फ़ॉर्म भरने में मदद करूँगी। आख़िर में सबमिट बटन आप ख़ुद दबाएँ।', docs: 'ये तैयार रखें', fill: 'फ़ॉर्म भरें', notReady: 'दस्तावेज़ तैयार नहीं, बाद में आऊँगा', later: 'ठीक है। ये दस्तावेज़ तैयार कर लीजिए, कभी भी वापस आइए।' },
    en: { hello: 'You came to apply for {s}. I will help you create the account and fill the form. You press Submit yourself.', docs: 'Keep these ready', fill: 'Fill the form', notReady: 'Documents not ready, come back later', later: 'OK. Get these documents ready and come back any time.' },
  };
  function readHashIntent() {
    const m = /[#&]mahiti=([^&]+)/.exec(location.hash);
    if (!m) return null;
    const rest = location.hash.replace(/[#&]mahiti=[^&]+/, '').replace(/^&/, '#');
    try { history.replaceState(history.state, '', location.pathname + location.search + (rest.length > 1 ? rest : '')); } catch { /* ignore */ }
    try {
      const bin = atob(decodeURIComponent(m[1]));
      const it = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
      return it && typeof it === 'object' ? { ...it, savedAt: Date.now() } : null;
    } catch { return null; }
  }
  async function intentMap() {
    try {
      if (chromeStore) return (await chromeStore.get(INTENT_KEY))[INTENT_KEY] ?? {};
      return JSON.parse(sessionStorage.getItem(INTENT_KEY) || '{}');
    } catch { return {}; }
  }
  async function saveIntentMap(map) {
    try {
      if (chromeStore) await chromeStore.set({ [INTENT_KEY]: map });
      else sessionStorage.setItem(INTENT_KEY, JSON.stringify(map));
    } catch { /* storage blocked: keep in memory only */ }
  }
  async function loadIntent() {
    const fresh = readHashIntent();
    const map = await intentMap();
    if (fresh) { map[location.origin] = fresh; await saveIntentMap(map); return fresh; }
    const it = map[location.origin];
    if (it && Date.now() - (it.savedAt ?? 0) < INTENT_TTL) return it;
    if (it) { delete map[location.origin]; await saveIntentMap(map); }
    return null;
  }
  async function saveRecent(item) {
    try {
      if (chromeStore) {
        const list = (await chromeStore.get(RECENT_KEY))[RECENT_KEY] ?? [];
        await chromeStore.set({ [RECENT_KEY]: [item, ...list.filter((x) => x.id !== item.id)].slice(0, 20) });
      } else {
        const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
        localStorage.setItem(RECENT_KEY, JSON.stringify([item, ...list.filter((x) => x.id !== item.id)].slice(0, 20)));
      }
    } catch { /* ignore */ }
  }
  function greetIntent(it) {
    const L = IT[it.lang] ? it.lang : lang;
    const t = IT[L];
    const title = it.service_text || it.service || '';
    const docs = Array.isArray(it.documents) ? it.documents.filter(Boolean).map(String) : [];
    panel.classList.remove('hidden');
    $('.fab').classList.add('hidden');
    $('#count').textContent = '';
    $('#bar').innerHTML = '';
    const hello = t.hello.split('{s}').join(title);
    $('#question').textContent = hello;
    const g = $('#guide');
    g.innerHTML = '';
    if (docs.length) {
      const d = document.createElement('div');
      d.className = 'docs';
      d.id = 'intentDocs';
      d.innerHTML = '<b></b><ul style="margin:0;padding-left:18px"></ul>';
      d.querySelector('b').textContent = t.docs;
      for (const x of docs) { const li = document.createElement('li'); li.textContent = x; d.querySelector('ul').appendChild(li); }
      g.appendChild(d);
      g.classList.remove('hidden');
    }
    const box = $('#opts');
    box.innerHTML = '';
    box.classList.remove('hidden');
    const fillB = document.createElement('button');
    fillB.type = 'button'; fillB.id = 'intentFill'; fillB.textContent = t.fill;
    fillB.addEventListener('click', () => { stopVoice(); box.classList.add('hidden'); start(); });
    const laterB = document.createElement('button');
    laterB.type = 'button'; laterB.id = 'intentLater'; laterB.textContent = t.notReady;
    laterB.addEventListener('click', async () => {
      stopVoice();
      await saveRecent({ id: `intent-${it.service || title}`, title, step: 'stepDocs', missing: docs, url: location.origin, at: Date.now() });
      box.classList.add('hidden');
      $('#question').textContent = t.later;
      speak(t.later);
    });
    box.append(fillB, laterB);
    speak(docs.length ? `${hello} ${t.docs}: ${docs.join(', ')}.` : hello);
  }
  loadIntent().then((it) => { if (it) { st.intent = it; greetIntent(it); } }).catch(() => {});

  // For demos and tests.
  window.mahitiForm = { start, answer: (t) => onAnswer(t), state: st };
})();
