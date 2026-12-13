// Finds the places on a form a person must act on: fill-in fields, blank
// lines, and the spots people get stuck on (signature, photo, thumb
// impression, date, place). Pass 1 of PDF Help: the form's own fields plus
// its text layer. Pure functions; PDF coordinates (y grows upwards).

export const KINDS = {
  signature: /signature|\bsign here\b|\bsign\b|ಸಹಿ|हस्ताक्षर/i,
  photo: /photograph|\bphoto\b|ಭಾವಚಿತ್ರ|ಫೋಟೋ|फोटो/i,
  thumb: /thumb|\blti\b|ಹೆಬ್ಬೆರಳ|ಹೆಬೆ್ಬ|अंगूठ/i,
  date: /(^|\s)date\b|ದಿನಾಂಕ|दिनांक|तारीख/i,
  place: /(^|\s)place\b\s*:|ಸ್ಥಳ\s*$|स्थान/i,
};

export function kindOf(text) {
  for (const [k, re] of Object.entries(KINDS)) if (re.test(text)) return k;
  return null;
}

const isLatin = (s) => /^[\x00-\x7f₹]+$/.test(s.trim());

// What a field is for, from its label or name (for filling from a profile).
export function profileKeyOf(label) {
  const l = String(label).toLowerCase();
  if (/father|husband|mother|guardian|ತಂದೆ|ಪತಿ|पिता/.test(l)) return null;
  if (/name|ಹೆಸರು/.test(l)) return 'name';
  if (/district|ಜಿಲ್ಲೆ/.test(l)) return 'district';
  if (/taluk|ತಾಲ್ಲೂಕು/.test(l)) return 'taluk';
  if (/income|ಆದಾಯ/.test(l)) return 'income';
  if (/address|ವಿಳಾಸ/.test(l)) return 'address';
  return null;
}

function near(items, page, x, y, { dyMax = 18, left = true } = {}) {
  return items
    .filter((i) => i.page === page && Math.abs(i.y - y) <= dyMax && (!left || i.x < x) && i.str.trim().length > 1 && !/^_+$/.test(i.str.trim()))
    .sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y) || b.x - a.x);
}

// Where the box usually is, centred on its caption: a photo caption sits
// inside its box; a signature or thumb caption sits just under its box.
function boxAround(kind, it) {
  const cx = it.x + it.w / 2;
  if (kind === 'photo') return [cx - 55, it.y - 80, cx + 55, it.y + 50];
  const half = Math.max(it.w, 90) / 2 + 8;
  return [cx - half, it.y + 14, cx + half, it.y + 68];
}

// widgets: [{ name, rect: [x1, y1, x2, y2], page }]
// items:   [{ str, x, y, w, h, page }]
export function findSpots({ widgets = [], items = [] }) {
  const spots = [];
  const taken = new Set();

  // Fill-in fields from the form itself; label = nearest text to the left
  // (the English line if the label is bilingual).
  for (const wdg of widgets) {
    const [x1, y1, x2, y2] = wdg.rect;
    const cands = near(items, wdg.page, x1, (y1 + y2) / 2, { dyMax: 24 });
    const en = cands.find((c) => isLatin(c.str));
    const label = (en ?? cands[0])?.str?.trim() ?? wdg.name.replace(/_/g, ' ');
    spots.push({ page: wdg.page, rect: [x1, y1, x2, y2], kind: kindOf(label) ?? 'field', label, fieldName: wdg.name, profileKey: profileKeyOf(`${label} ${wdg.name}`) });
  }

  // Signature, photo, thumb, date and place from the text layer.
  const keyItems = items.filter((i) => kindOf(i.str));
  for (const it of keyItems) {
    const kind = kindOf(it.str);
    const dup = spots.find((s) => s.anchor && s.page === it.page && s.kind === kind && Math.abs(s.anchor.y - it.y) < 40 && Math.abs(s.anchor.x - it.x) < 120);
    if (dup) {
      // Prefer the English caption: its width is measured reliably.
      // Width from the English line, height from the higher of the two caption lines.
      if (isLatin(it.str)) { dup.label = it.str.trim(); if (kind !== 'date' && kind !== 'place') dup.rect = boxAround(kind, { ...it, y: Math.max(dup.anchor.y, it.y) }); }
      continue;
    }
    let rect;
    if (kind === 'date' || kind === 'place') {
      const blank = items.find((b) => b.page === it.page && /_{4,}/.test(b.str) && Math.abs(b.y - it.y) < 8 && b.x > it.x);
      rect = blank ? [blank.x, blank.y - 3, blank.x + blank.w, blank.y + 12] : [it.x + it.w + 4, it.y - 3, it.x + it.w + 130, it.y + 12];
      if (blank) taken.add(blank);
    } else {
      rect = boxAround(kind, it);
    }
    spots.push({ page: it.page, rect, kind, label: it.str.trim(), anchor: { x: it.x, y: it.y } });
  }

  // Remaining blank lines ("______") are fields too.
  for (const b of items.filter((i) => /_{5,}/.test(i.str) && !taken.has(i))) {
    const lab = near(items, b.page, b.x, b.y, { dyMax: 8 })[0];
    if (lab && kindOf(lab.str)) continue;
    spots.push({ page: b.page, rect: [b.x, b.y - 3, b.x + b.w, b.y + 12], kind: 'field', label: lab?.str?.trim() ?? '', profileKey: profileKeyOf(lab?.str ?? '') });
  }

  // Reading order: page, then top to bottom, then left to right.
  spots.sort((a, b) => a.page - b.page || (b.rect[3] - a.rect[3]) || (a.rect[0] - b.rect[0]));
  return spots.map((s, i) => { const { anchor, ...rest } = s; return { id: i + 1, ...rest }; });
}

export const SAY_KN = {
  field: '{label}: ಇಲ್ಲಿ ಬರೆಯಿರಿ.',
  signature: 'ಇಲ್ಲಿ ನಿಮ್ಮ ಸಹಿ ಮಾಡಿ. ಮಾಹಿತಿ ನಿಮ್ಮ ಪರವಾಗಿ ಎಂದಿಗೂ ಸಹಿ ಮಾಡುವುದಿಲ್ಲ.',
  photo: 'ಇಲ್ಲಿ ನಿಮ್ಮ ಪಾಸ್‌ಪೋರ್ಟ್ ಅಳತೆಯ ಭಾವಚಿತ್ರ ಅಂಟಿಸಿ.',
  thumb: 'ಸಹಿ ಮಾಡಲು ಆಗದಿದ್ದರೆ, ಇಲ್ಲಿ ಎಡ ಹೆಬ್ಬೆರಳಿನ ಗುರುತು ಹಾಕಿ.',
  date: 'ಇಲ್ಲಿ ಸಲ್ಲಿಸುವ ದಿನದ ದಿನಾಂಕ ಬರೆಯಿರಿ.',
  place: 'ಇಲ್ಲಿ ನಿಮ್ಮ ಊರಿನ ಹೆಸರು ಬರೆಯಿರಿ.',
};
export const SAY_EN = {
  field: '{label}: write here.',
  signature: 'Sign here yourself. Mahiti never signs for you.',
  photo: 'Paste your passport-size photo here.',
  thumb: 'If you cannot sign, put your left thumb impression here.',
  date: 'Write the date you submit it here.',
  place: 'Write the name of your town or village here.',
};
export const STAMP_EN = { signature: 'Sign here →', photo: 'Paste photo', thumb: 'Thumb impression', date: 'Write date →', place: 'Write place →' };
export const STAMP_KN = { signature: 'ಇಲ್ಲಿ ಸಹಿ ಮಾಡಿ →', photo: 'ಭಾವಚಿತ್ರ ಅಂಟಿಸಿ', thumb: 'ಹೆಬ್ಬೆರಳಿನ ಗುರುತು', date: 'ದಿನಾಂಕ ಬರೆಯಿರಿ →', place: 'ಸ್ಥಳ ಬರೆಯಿರಿ →' };
