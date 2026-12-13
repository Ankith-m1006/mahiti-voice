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
      foot: 'Skips captcha and OTP · never submits · nothing stored', badgeFilled: '✓ filled by voice', badgeSkip: 'Skipped · you type this', submitNote: 'You press Submit. Mahiti never does.',
      listening: 'ಕೇಳುತ್ತಿದೆ… ಮಾತನಾಡಿ', speak: 'ಒತ್ತಿ ಮಾತನಾಡಿ', noMic: 'ಮೈಕ್ ಅನುಮತಿ ಸಿಗಲಿಲ್ಲ. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    },
    en: {
      brand: 'ಮಾಹಿತಿ', start: 'ಮಾಹಿತಿ', field: 'FIELD {i} OF {n}', heard: 'heard', wants: 'Form wants English',
      ask: 'Say the {label}.', needAnswer: 'Please say the {label}.', askSelect: 'Which {label}? {opts}', askRadio: '{label}: {opts}?', filled: 'Filled “{v}”. Is that right?',
      notMatched: 'I could not match that. Say it again, or say skip.', captcha: 'This is a captcha. Please type it yourself.', otp: 'This is an OTP. Please type it yourself.',
      file: 'Please attach this file yourself.', done: 'All filled. Please check and press Submit yourself.', stopped: 'Stopped.', none: 'I found no fields to fill on this page.',
      ok: 'OK · next', redo: 'Change', skip: 'Skip', stop: 'Stop', type: 'Type…', send: 'Send',
      foot: 'Skips captcha and OTP · never submits · nothing stored', badgeFilled: '✓ filled by voice', badgeSkip: 'Skipped · you type this', submitNote: 'You press Submit. Mahiti never does.',
      listening: 'Listening… speak now', speak: 'Tap to speak', noMic: 'No microphone permission. Type below.',
    },
  };
  const lang = (document.documentElement.lang || '').startsWith('en') && !/[ಀ-೿]/.test(document.body.innerText.slice(0, 4000)) ? 'en' : 'kn';
  const tr = (k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.split(`{${a}}`).join(b), T[lang][k] ?? T.en[k] ?? k);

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
    <form class="typed" id="typed"><input id="typedIn" placeholder="${T[lang].type}" aria-label="${T[lang].type}"><button type="submit">${T[lang].send}</button></form>
    <div class="keys">
      <button class="go" data-cmd="next">${T[lang].ok}</button><button data-cmd="redo">${T[lang].redo}</button>
      <button data-cmd="skip">${T[lang].skip}</button><button data-cmd="stop">${T[lang].stop}</button>
    </div>
    <p class="foot">${T[lang].foot}</p>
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
    b.textContent = text;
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
    st.fields = kit.readForm(document);
    st.i = 0;
    st.running = true;
    wakeAudio(true);
    panel.classList.remove('hidden');
    $('.fab').classList.add('hidden');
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

  function onAnswer(text) {
    const cmd = kit.panelCommand(text);
    if (cmd === 'stop') return stop();
    if (cmd === 'back') { st.i = Math.max(0, st.i - 1); return ask(); }
    if (cmd === 'skip') { st.i += 1; return ask(); }
    if (st.phase === 'confirm') {
      if (cmd === 'next') { st.i += 1; return ask(); }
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

  function fill(f, text) {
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
    sayThenListen(tr('filled', { v: kit.readBack(f.kind, shown) }));
  }

  function finish() {
    st.running = false;
    st.fields.forEach((x) => highlight(x, false));
    $('#count').textContent = '';
    $('#question').textContent = '✓';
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

  // ---------- wiring ----------
  $('.fab').addEventListener('click', start);
  $('.close').addEventListener('click', () => { stop(); wakeAudio(false); panel.classList.add('hidden'); $('.fab').classList.remove('hidden'); });
  $('#talk').addEventListener('click', () => { if (!st.running) { start(); return; } if (panel.classList.contains('listening')) { stopListening(); panel.classList.remove('listening'); $('#talkLabel').textContent = T[lang].speak; return; } stopVoice(); panel.classList.remove('speaking'); listen(); });
  $('#orb').addEventListener('click', () => { stopVoice(); panel.classList.remove('speaking'); listen(); });
  root.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    stopListening(); stopVoice();
    const c = b.dataset.cmd;
    if (!st.running && c !== 'stop') { start(); return; }
    if (c === 'next') { st.i += 1; ask(); } else if (c === 'redo') { if (current()) clear(current()); ask(); } else if (c === 'skip') { st.i += 1; ask(); } else stop();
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

  // For demos and tests.
  window.mahitiForm = { start, answer: (t) => onAnswer(t), state: st };
})();
