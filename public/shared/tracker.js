// Tracking a filed request: when it was filed, the reply clock, the new
// 2-working-day portal registration clock for paper applications, and
// calendar reminders. Pure functions, no browser APIs.

import { normalise, matchForm, containsAny } from './lexicon.js';
import { addDays } from './drafter.js';

const DAY = 86400000;

function toDate(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); }
function toIso(dt) { return dt.toISOString().slice(0, 10); }

// n working days after a date, counting Monday to Friday only. Public
// holidays are not known to Mahiti, so the screen says "please confirm".
export function workingDaysAfter(iso, n) {
  let dt = toDate(iso);
  let left = n;
  while (left > 0) {
    dt = new Date(dt.getTime() + DAY);
    const wd = dt.getUTCDay();
    if (wd !== 0 && wd !== 6) left -= 1;
  }
  return toIso(dt);
}

const TODAY = ['today', 'ಇವತ್ತು', 'ಇಂದು', 'ಈವತ್ತು', 'आज'];
const YESTERDAY = ['yesterday', 'ನಿನ್ನೆ', 'कल'];
const DAYS_AGO = /(\d+)\s*(days? ago|ದಿನದ ಹಿಂದೆ|ದಿನಗಳ ಹಿಂದೆ|ದಿನ ಹಿಂದೆ|दिन पहले)/;
const MONTHS = [
  ['jan', 'ಜನವರಿ', 'जनवरी'], ['feb', 'ಫೆಬ್ರವರಿ', 'फ़रवरी', 'फरवरी'], ['mar', 'ಮಾರ್ಚ್', 'मार्च'], ['apr', 'ಏಪ್ರಿಲ್', 'अप्रैल'],
  ['may', 'ಮೇ', 'मई'], ['jun', 'ಜೂನ್', 'जून'], ['jul', 'ಜುಲೈ', 'जुलाई'], ['aug', 'ಆಗಸ್ಟ್', 'अगस्त'],
  ['sep', 'ಸೆಪ್ಟೆಂಬರ್', 'सितंबर'], ['oct', 'ಅಕ್ಟೋಬರ್', 'अक्टूबर'], ['nov', 'ನವೆಂಬರ್', 'नवंबर'], ['dec', 'ಡಿಸೆಂಬರ್', 'दिसंबर'],
];

// "ಇವತ್ತು", "ನಿನ್ನೆ", "3 ದಿನದ ಹಿಂದೆ", "2 ಡಿಸೆಂಬರ್", "2/12/2026" -> ISO date, or null.
// Never a date in the future.
export function parseFiledOn(text, today) {
  const m = matchForm(text);
  if (!m) return null;
  if (TODAY.some((w) => m.includes(w))) return today;
  if (YESTERDAY.some((w) => m.includes(w)) && !/परसों/.test(m)) return addDays(today, -1);
  const ago = m.match(DAYS_AGO);
  if (ago) return addDays(today, -Number(ago[1]));
  const nums = (normalise(m).match(/\d+/g) ?? []).map(Number);
  let mo = 0;
  MONTHS.forEach((names, i) => { if (names.some((n) => m.includes(n))) mo = i + 1; });
  let d; let y;
  if (mo) { d = nums.find((n) => n >= 1 && n <= 31); y = nums.find((n) => n > 2000); }
  else if (nums.length >= 2) { [d, mo, y] = nums; }
  if (!d || !mo || mo > 12) return null;
  const year = y ?? Number(today.slice(0, 4));
  let iso = `${year}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  if (!y && iso > today) iso = `${year - 1}${iso.slice(4)}`;
  return iso > today ? null : iso;
}

export function wantsAppeal(text) {
  return containsAny(text, ['ಮೇಲ್ಮನವಿ', 'appeal', 'अपील', 'मेलमनवि']);
}

export function paperOrOnline(text) {
  const m = matchForm(text);
  if (containsAny(m, ['online', 'portal', 'ಆನ್‌ಲೈನ್', 'ಆನ್ಲೈನ್', 'ಪೋರ್ಟಲ್', 'ऑनलाइन', 'पोर्टल'])) return 'online';
  if (containsAny(m, ['paper', 'post', 'hand', 'office', 'ಕಾಗದ', 'ಪೋಸ್ಟ್', 'ಅಂಚೆ', 'ಕಚೇರಿ', 'ಕೈಯಲ್ಲಿ', 'कागज़', 'काग़ज़', 'डाक', 'दफ़्तर'])) return 'paper';
  return null;
}

// Everything the screen needs for one saved request.
export function track(item, today, { replyDays = 30, appealDays = 30, registrationDays = 2 } = {}) {
  const filed = item.filedOn ?? item.savedOn;
  const due = addDays(filed, item.draft?.replyDays ?? replyDays);
  const left = Math.round((toDate(due) - toDate(today)) / DAY);
  const appealBy = addDays(due, item.draft?.appealDays ?? appealDays);
  const out = { filed, filedKnown: Boolean(item.filedOn), due, left, late: left < 0, appealBy, appealOpen: left < 0 && today <= appealBy };
  if (item.mode === 'paper' && item.filedOn) {
    out.registrationDue = workingDaysAfter(item.filedOn, registrationDays);
    out.registrationLate = !item.regNo && today > out.registrationDue;
  }
  return out;
}

function icsDate(iso) { return iso.replace(/-/g, ''); }
function icsText(s) { return String(s).replace(/[\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n'); }

// Two all-day reminders: day 25 (reply due soon) and day 31 (no reply:
// appeal). Works in any phone calendar, no SMS provider needed.
export function icsFor(item, title, lines) {
  const filed = item.filedOn ?? item.savedOn;
  const days = item.draft?.replyDays ?? 30;
  const ev = (n, summary, body) => [
    'BEGIN:VEVENT',
    `UID:mahiti-${item.id}-${n}@mahiti.local`,
    `DTSTAMP:${icsDate(filed)}T000000Z`,
    `DTSTART;VALUE=DATE:${icsDate(addDays(filed, n))}`,
    `DTEND;VALUE=DATE:${icsDate(addDays(filed, n + 1))}`,
    `SUMMARY:${icsText(summary)}`,
    `DESCRIPTION:${icsText(body)}`,
    'BEGIN:VALARM', 'TRIGGER:PT9H', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(summary)}`, 'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mahiti Voice//RTI reminders//EN', 'CALSCALE:GREGORIAN',
    ev(days - 5, `${title}: ${lines.soon}`, lines.soonBody),
    ev(days + 1, `${title}: ${lines.late}`, lines.lateBody),
    'END:VCALENDAR', '',
  ].join('\r\n');
}
