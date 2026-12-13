// The demo journey's tick tracker: Profile · Found service · Filled ·
// Submitted · PDF · Follow-up. Kept in localStorage, so every tab on this
// site (the app, the demo form, PDF Help, the status page) shows the same
// ticks and they fill in live (storage events). Shown only during the demo.

const KEY = 'mahiti.demo.ticks.v1';
export const STEPS = [
  ['profile', 'Profile', 'ಪ್ರೊಫೈಲ್'],
  ['found', 'Found service', 'ಸೇವೆ ಸಿಕ್ಕಿತು'],
  ['filled', 'Filled', 'ತುಂಬಿದೆ'],
  ['submitted', 'Submitted', 'ಸಲ್ಲಿಸಿದೆ'],
  ['pdf', 'PDF', 'PDF'],
  ['followup', 'Follow-up', 'ಅನುಸರಣೆ'],
];

export function getTicks() {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}
export function demoOn() { return Boolean(getTicks()); }
export function startDemo() { try { localStorage.setItem(KEY, JSON.stringify({})); } catch { /* private mode */ } window.dispatchEvent(new Event('mahiti-ticks')); }
export function tick(step) {
  const t = getTicks();
  if (!t || t[step]) return;
  t[step] = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { return; }
  window.dispatchEvent(new Event('mahiti-ticks'));
}
export function resetDemo() {
  for (const k of [KEY, 'mahiti.recent.v1', 'mahiti.intent.v1', 'mahiti.profile.v1', 'mahiti.requests.v1', 'mahiti.demo.app.v1']) localStorage.removeItem(k);
  window.dispatchEvent(new Event('mahiti-ticks'));
}

const CSS = `
.mticks { position: sticky; top: 0; z-index: 50; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; padding: 8px 10px; background: #111827; font: 700 15px Manrope, system-ui, sans-serif; }
.mticks .t { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; color: #9ca3af; background: #1f2937; transition: background .3s, color .3s; }
.mticks .t.on { background: #16a34a; color: #fff; }
.mticks .t svg { width: 16px; height: 16px; }
.mticks .call { color: #fff; background: #0f3d2e; border-radius: 999px; padding: 6px 12px; text-decoration: none; font-size: 13px; }
.mticks .demo { color: #fbbf24; font-size: 12px; letter-spacing: .12em; align-self: center; margin-right: 6px; }
`;
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const DOT = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor"/></svg>';

// Draws the bar at the top of the page and keeps it live.
export function mountTicks(kn = false) {
  if (!document.getElementById('mticks-css')) {
    const st = document.createElement('style');
    st.id = 'mticks-css';
    st.textContent = CSS;
    document.head.append(st);
  }
  let bar = document.getElementById('mticks');
  const draw = () => {
    const t = getTicks();
    if (!t) { bar?.remove(); bar = null; return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'mticks'; bar.className = 'mticks'; bar.setAttribute('aria-label', 'Demo progress'); document.body.prepend(bar); }
    const all = STEPS.every(([k]) => t[k]);
    bar.innerHTML = `<span class="demo">DEMO</span>${STEPS.map(([k, en, knl]) => `<span class="t${t[k] ? ' on' : ''}" data-tick="${k}">${t[k] ? CHECK : DOT}${kn ? knl : en}</span>`).join('')}${all ? '<a class="call" href="tel:+918065393623">Questions later? Call 080 6539 3623</a>' : ''}`;
  };
  draw();
  window.addEventListener('storage', (e) => { if (e.key === KEY) draw(); });
  window.addEventListener('mahiti-ticks', draw);
  return draw;
}
