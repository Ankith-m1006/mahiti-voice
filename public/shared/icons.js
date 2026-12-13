// Mahiti's icons: small inline SVGs (no emoji), drawn with currentColor
// so they follow the text colour. icon('mic') returns an <svg> element;
// ICON_SVG.mic is the same as markup for static HTML.

export const ICON_SVG = {
  mic: '<svg class="ic" viewBox="0 0 24 24" width="1.1em" height="1.1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  speaker: '<svg class="ic" viewBox="0 0 24 24" width="1.1em" height="1.1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  enter: '<svg class="ic" viewBox="0 0 24 24" width="1.1em" height="1.1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 5v7a3 3 0 0 1-3 3H6"/><path d="m10 11-4 4 4 4"/></svg>',
};

export function icon(name) {
  const t = document.createElement('template');
  t.innerHTML = ICON_SVG[name] ?? '';
  return t.content.firstChild;
}

// "label" with an icon in front, for buttons and lines built in code.
export function withIcon(el, name, text) {
  el.replaceChildren(icon(name), document.createTextNode(` ${text}`));
  return el;
}
