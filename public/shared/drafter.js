// Deterministic RTI drafter. No network, no model: the same answers always
// give the same application. Legal facts (fee, payment modes, deadlines,
// BPL exemption) are read from the rules files and never written here.

import { CASES, OFFICES, detectCase } from './cases.js';
import { containsAny, normalise, placeKind } from './lexicon.js';
import { LANGS } from './i18n.js';

// ---- rules access -------------------------------------------------------

// rules = { central: {facts}, karnataka: {facts}, authorities: {facts} }
export function fact(rules, file, id) {
  const f = rules?.[file]?.facts?.[id];
  return f ?? null;
}

export function factValue(rules, file, id, fallback = null) {
  const f = fact(rules, file, id);
  return f && f.value !== undefined && f.value !== null ? f.value : fallback;
}

function asNumber(v) {
  if (typeof v === 'number') return v;
  const m = String(v ?? '').match(/\d+/);
  return m ? Number(m[0]) : null;
}

function asList(v) {
  if (Array.isArray(v)) return v.map(String);
  if (v === null || v === undefined || v === '') return [];
  return String(v).split(/\s*[,;]\s*/).filter(Boolean);
}

// The legal numbers the app needs, each with where it came from.
export function legalBasics(rules) {
  const pick = (file, id) => {
    const f = fact(rules, file, id);
    return f ? { value: f.value, law: f.law, source_url: f.source_url, verified: !!f.verified, text_en: f.text_en } : null;
  };
  const replyDays = asNumber(factValue(rules, 'central', 'reply_days'));
  const appealDays = asNumber(factValue(rules, 'central', 'first_appeal_days'));
  const lifeHours = asNumber(factValue(rules, 'central', 'life_liberty_hours'));
  const fee = asNumber(factValue(rules, 'karnataka', 'ka_application_fee'));
  return {
    replyDays,
    appealDays,
    lifeHours,
    fee,
    // Only the verified Form-A list is printed on the application.
    feeModes: asList(factValue(rules, 'karnataka', 'ka_payment_modes_form_a')),
    citations: [
      pick('central', 'reply_days'),
      pick('central', 'life_liberty_hours'),
      pick('central', 'bpl_no_fee'),
      pick('central', 'first_appeal_days'),
      pick('central', 'deemed_refusal'),
      pick('karnataka', 'ka_application_fee'),
      pick('karnataka', 'ka_payment_modes_form_a'),
      pick('karnataka', 'ka_bpl_exemption'),
    ].filter(Boolean),
  };
}

// ---- dates ---------------------------------------------------------------

export function todayISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(fromIso, toIso) {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export function formatDate(iso, lang) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  try {
    return new Intl.DateTimeFormat(LANGS[lang]?.locale ?? 'en-IN', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    }).format(dt);
  } catch {
    return iso;
  }
}

// ---- understanding the request ------------------------------------------

export function classify(question) {
  return detectCase(question, containsAny);
}

export function officeOptions(caseId, place) {
  const c = CASES[caseId] ?? CASES.generic;
  const kind = placeKind(place) ?? 'unknown';
  return c.offices[kind] ?? c.offices.unknown;
}

function fill(s, vars) {
  let out = s;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v ?? '');
  return out.replace(/,\s*,/g, ',').replace(/,\s*$/, '').trim();
}

export function officeName(key, lang, vars) {
  const o = OFFICES[key] ?? OFFICES.user_named;
  return fill(o.name[lang] ?? o.name.en, vars);
}

export function officeShort(key, lang, vars = {}) {
  const o = OFFICES[key] ?? OFFICES.user_named;
  return fill(o.short[lang] ?? o.short.en, vars);
}

// ---- the draft -----------------------------------------------------------

// answers: { lang, question, caseId?, place, period, officeKey?, officeText?,
//            name, address, bpl, today? }
export function buildDraft(answers, rules) {
  const lang = answers.lang in LANGS ? answers.lang : 'en';
  const langs = lang === 'en' ? ['en'] : [lang, 'en'];
  const question = normalise(answers.question);
  const caseId = answers.caseId ?? classify(question);
  const c = CASES[caseId] ?? CASES.generic;
  const place = normalise(answers.place);
  const officeKey = answers.officeKey ?? officeOptions(caseId, place)[0];
  const vars = { place, office: normalise(answers.officeText) || '', q: question };

  const by = (obj) => Object.fromEntries(langs.map((l) => [l, fill(obj[l] ?? obj.en, vars)]));

  const points = (c.points.en).map((_, i) => ({
    text: Object.fromEntries(langs.map((l) => [l, fill((c.points[l] ?? c.points.en)[i], vars)])),
    edited: false,
  }));

  const basics = legalBasics(rules);
  const today = answers.today ?? todayISO();
  const dueDate = basics.replyDays ? addDays(today, basics.replyDays) : null;
  const appealBy = dueDate && basics.appealDays ? addDays(dueDate, basics.appealDays) : null;

  return {
    version: 1,
    lang,
    langs,
    caseId,
    question,
    office: Object.fromEntries(langs.map((l) => [l, officeName(officeKey, l, vars)])),
    officeKey,
    officeFact: OFFICES[officeKey]?.fact ?? null,
    // Office names are not yet checked against an official list; the UI
    // and the PDF say so.
    officeVerified: Boolean(fact(rules, 'authorities', OFFICES[officeKey]?.fact ?? '')?.verified),
    subject: by(c.subject),
    place,
    period: normalise(answers.period),
    points,
    applicant: { name: normalise(answers.name), address: normalise(answers.address) },
    bpl: !!answers.bpl,
    fee: {
      amount: basics.fee,
      modes: basics.feeModes,
      bplNote: factValue(rules, 'karnataka', 'ka_bpl_exemption'),
    },
    createdOn: today,
    dueDate,
    appealBy,
    replyDays: basics.replyDays,
    appealDays: basics.appealDays,
    lifeHours: basics.lifeHours,
    citations: basics.citations,
    drafter: 'rules',
  };
}

// Voice edits come in the user's language only; the English column keeps
// the user's own words so nothing is silently translated.
export function editPoint(draft, index, text) {
  const t = normalise(text);
  const points = draft.points.map((p, i) => (i === index
    ? { text: Object.fromEntries(draft.langs.map((l) => [l, t])), edited: true }
    : p));
  return { ...draft, points };
}

export function removePoint(draft, index) {
  if (draft.points.length <= 1) return draft;
  return { ...draft, points: draft.points.filter((_, i) => i !== index) };
}

export function addPoint(draft, text) {
  const t = normalise(text);
  return { ...draft, points: [...draft.points, { text: Object.fromEntries(draft.langs.map((l) => [l, t])), edited: true }] };
}

// ---- plain text ---------------------------------------------------------

const LABELS = {
  en: {
    title: 'Application under Section 6(1) of the Right to Information Act, 2005',
    to: 'To', subject: 'Subject', name: 'Full name of applicant', address: 'Address',
    place: 'Place', period: 'Period (year to which the information relates)', info: 'Details of the information required',
    pio: 'Designation and address of the Public Information Officer',
    delivery: 'I request the information by post at the address above.',
    citizen: 'I am a citizen of India.',
    feePaid: 'Application fee: Rs {fee}, paid by (tick one): {modes}.',
    feeUnknown: 'Application fee: check with the office (not found in the rules file).',
    bpl: 'I belong to a Below Poverty Line family. A copy of my BPL card is attached. I request exemption from fees under Section 7(5) of the RTI Act, 2005.',
    sign: 'Signature', date: 'Date',
    asSpoken: '(in the applicant\'s words)',
  },
  kn: {
    title: 'ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005 ರ ಪ್ರಕರಣ 6(1) ರ ಅಡಿಯಲ್ಲಿ ಅರ್ಜಿ',
    to: 'ಇವರಿಗೆ', subject: 'ವಿಷಯ', name: 'ಅರ್ಜಿದಾರರ ಪೂರ್ಣ ಹೆಸರು', address: 'ವಿಳಾಸ',
    place: 'ಸ್ಥಳ', period: 'ಮಾಹಿತಿಗೆ ಸಂಬಂಧಿಸಿದ ಅವಧಿ', info: 'ಬೇಕಾಗಿರುವ ಮಾಹಿತಿಯ ವಿವರ',
    pio: 'ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿಯ ಹುದ್ದೆ ಮತ್ತು ವಿಳಾಸ',
    delivery: 'ಮಾಹಿತಿಯನ್ನು ಮೇಲಿನ ವಿಳಾಸಕ್ಕೆ ಅಂಚೆ ಮೂಲಕ ಕಳುಹಿಸಲು ಕೋರುತ್ತೇನೆ.',
    citizen: 'ನಾನು ಭಾರತದ ಪ್ರಜೆ.',
    feePaid: 'ಅರ್ಜಿ ಶುಲ್ಕ: ರೂ. {fee}, ಪಾವತಿ ವಿಧಾನ (ಒಂದನ್ನು ಗುರುತಿಸಿ): {modes}.',
    feeUnknown: 'ಅರ್ಜಿ ಶುಲ್ಕ: ಕಚೇರಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.',
    bpl: 'ನಾನು ಬಡತನ ರೇಖೆಗಿಂತ ಕೆಳಗಿನ (ಬಿಪಿಎಲ್) ಕುಟುಂಬಕ್ಕೆ ಸೇರಿದ್ದೇನೆ. ನನ್ನ ಬಿಪಿಎಲ್ ಕಾರ್ಡ್‌ನ ಪ್ರತಿಯನ್ನು ಲಗತ್ತಿಸಿದ್ದೇನೆ. ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005 ರ ಪ್ರಕರಣ 7(5) ರ ಅಡಿಯಲ್ಲಿ ಶುಲ್ಕ ವಿನಾಯಿತಿ ಕೋರುತ್ತೇನೆ.',
    sign: 'ಸಹಿ', date: 'ದಿನಾಂಕ',
    asSpoken: '(ಅರ್ಜಿದಾರರ ಮಾತಿನಲ್ಲಿ)',
  },
  hi: {
    title: 'सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के तहत आवेदन',
    to: 'सेवा में', subject: 'विषय', name: 'आवेदक का पूरा नाम', address: 'पता',
    place: 'स्थान', period: 'जानकारी से जुड़ी अवधि', info: 'माँगी गई जानकारी का विवरण',
    pio: 'लोक सूचना अधिकारी का पद और पता',
    delivery: 'कृपया जानकारी ऊपर दिए पते पर डाक से भेजें।',
    citizen: 'मैं भारत का नागरिक हूँ।',
    feePaid: 'आवेदन शुल्क: रु. {fee}, भुगतान का तरीका (एक पर निशान लगाएँ): {modes}।',
    feeUnknown: 'आवेदन शुल्क: दफ़्तर से पुष्टि करें।',
    bpl: 'मैं गरीबी रेखा से नीचे (बीपीएल) परिवार से हूँ। मेरे बीपीएल कार्ड की प्रति संलग्न है। सूचना का अधिकार अधिनियम, 2005 की धारा 7(5) के तहत शुल्क से छूट का अनुरोध करता/करती हूँ।',
    sign: 'हस्ताक्षर', date: 'तारीख',
    asSpoken: '(आवेदक के शब्दों में)',
  },
};

export function labels(lang) {
  return LABELS[lang] ?? LABELS.en;
}

// Display names only; which modes are allowed comes from the rules file.
const MODE_NAMES = {
  kn: [[/postal order/i, 'ಭಾರತೀಯ ಅಂಚೆ ಆದೇಶ (ಐಪಿಒ)'], [/demand draft/i, 'ಡಿಮ್ಯಾಂಡ್ ಡ್ರಾಫ್ಟ್ (ಡಿಡಿ)'], [/^cash/i, 'ನಗದು']],
  hi: [[/postal order/i, 'भारतीय पोस्टल ऑर्डर (आईपीओ)'], [/demand draft/i, 'डिमांड ड्राफ़्ट (डीडी)'], [/^cash/i, 'नकद']],
};

export function modeName(mode, lang) {
  const hit = (MODE_NAMES[lang] ?? []).find(([re]) => re.test(mode));
  return hit ? hit[1] : mode;
}

export function feeLine(draft, lang) {
  const L = labels(lang);
  if (draft.bpl) return L.bpl;
  if (!draft.fee.amount) return L.feeUnknown;
  const modes = draft.fee.modes.map((m) => `[ ] ${modeName(m, lang)}`).join('  ');
  return L.feePaid.replace('{fee}', draft.fee.amount).replace('{modes}', modes || '-');
}

export function renderText(draft, lang = 'en') {
  const L = labels(lang);
  const lines = [];
  lines.push(L.title, '');
  lines.push(`${L.to}:`, draft.office[lang] ?? draft.office.en, '');
  lines.push(`${L.subject}: ${draft.subject[lang] ?? draft.subject.en}`, '');
  lines.push(`1. ${L.name}: ${draft.applicant.name || '________'}`);
  lines.push(`2. ${L.address}: ${draft.applicant.address || '________'}`);
  lines.push(`3. ${L.info} (${L.place}: ${draft.place || '________'}):`);
  draft.points.forEach((p, i) => {
    lines.push(`   ${i + 1}) ${p.text[lang] ?? p.text.en}${p.edited && lang === 'en' && draft.lang !== 'en' ? ` ${L.asSpoken}` : ''}`);
  });
  lines.push(`4. ${L.period}: ${draft.period || '________'}`);
  lines.push(`5. ${L.pio}: ${draft.office[lang] ?? draft.office.en}`);
  lines.push(`6. ${feeLine(draft, lang)}`);
  lines.push('', L.citizen, L.delivery, '');
  lines.push(`${L.date}: ${formatDate(draft.createdOn, lang)}`);
  lines.push(`${L.sign}: ________`);
  return lines.join('\n');
}

// ---- First Appeal (Section 19(1)) ---------------------------------------

const APPEAL = {
  en: {
    title: 'First Appeal under Section 19(1) of the Right to Information Act, 2005',
    to: 'To: The First Appellate Authority (officer senior in rank to the Public Information Officer), {office}',
    facts: 'On {filed}, I filed an application under Section 6(1) of the RTI Act, 2005 with the Public Information Officer, {office}. No reply was received within {days} days. Under Section 7(2) of the Act this is deemed to be a refusal of the information.',
    prayer: 'I request you to direct the Public Information Officer to give me the information sought, free of charge under Section 7(6) of the Act, and to take action under the Act for the delay.',
    attached: 'Attached: a copy of my RTI application and proof of filing.',
    sought: 'Information sought in the original application:',
  },
  kn: {
    title: 'ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005 ರ ಪ್ರಕರಣ 19(1) ರ ಅಡಿಯಲ್ಲಿ ಪ್ರಥಮ ಮೇಲ್ಮನವಿ',
    to: 'ಇವರಿಗೆ: ಪ್ರಥಮ ಮೇಲ್ಮನವಿ ಪ್ರಾಧಿಕಾರಿ (ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿಗಿಂತ ಮೇಲಿನ ಶ್ರೇಣಿಯ ಅಧಿಕಾರಿ), {office}',
    facts: 'ನಾನು {filed} ರಂದು ಮಾಹಿತಿ ಹಕ್ಕು ಅಧಿನಿಯಮ, 2005 ರ ಪ್ರಕರಣ 6(1) ರ ಅಡಿಯಲ್ಲಿ {office} ಇವರಿಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಿದ್ದೆ. {days} ದಿನಗಳ ಒಳಗೆ ಯಾವುದೇ ಉತ್ತರ ಬಂದಿಲ್ಲ. ಅಧಿನಿಯಮದ ಪ್ರಕರಣ 7(2) ರ ಪ್ರಕಾರ ಇದನ್ನು ಮಾಹಿತಿ ನಿರಾಕರಣೆ ಎಂದು ಪರಿಗಣಿಸಲಾಗುತ್ತದೆ.',
    prayer: 'ಕೋರಿದ ಮಾಹಿತಿಯನ್ನು ಅಧಿನಿಯಮದ ಪ್ರಕರಣ 7(6) ರ ಅಡಿಯಲ್ಲಿ ಉಚಿತವಾಗಿ ನೀಡುವಂತೆ ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿಗೆ ನಿರ್ದೇಶಿಸಬೇಕು ಮತ್ತು ವಿಳಂಬಕ್ಕೆ ಅಧಿನಿಯಮದಂತೆ ಕ್ರಮ ಕೈಗೊಳ್ಳಬೇಕು ಎಂದು ಕೋರುತ್ತೇನೆ.',
    attached: 'ಲಗತ್ತು: ನನ್ನ ಮಾಹಿತಿ ಹಕ್ಕು ಅರ್ಜಿಯ ಪ್ರತಿ ಮತ್ತು ಸಲ್ಲಿಸಿದ ಪುರಾವೆ.',
    sought: 'ಮೂಲ ಅರ್ಜಿಯಲ್ಲಿ ಕೋರಿದ ಮಾಹಿತಿ:',
  },
  hi: {
    title: 'सूचना का अधिकार अधिनियम, 2005 की धारा 19(1) के तहत प्रथम अपील',
    to: 'सेवा में: प्रथम अपील अधिकारी (लोक सूचना अधिकारी से वरिष्ठ अधिकारी), {office}',
    facts: 'मैंने {filed} को सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के तहत {office} को आवेदन दिया था। {days} दिन में कोई जवाब नहीं मिला। अधिनियम की धारा 7(2) के अनुसार इसे सूचना देने से इनकार माना जाता है।',
    prayer: 'अनुरोध है कि लोक सूचना अधिकारी को माँगी गई जानकारी अधिनियम की धारा 7(6) के तहत मुफ़्त देने का निर्देश दें, और देरी पर अधिनियम के अनुसार कार्रवाई करें।',
    attached: 'संलग्न: मेरे आरटीआई आवेदन की प्रति और जमा करने का प्रमाण।',
    sought: 'मूल आवेदन में माँगी गई जानकारी:',
  },
};

export function appealLabels(lang) {
  return APPEAL[lang] ?? APPEAL.en;
}

export function buildAppeal(draft, filedOn = draft.createdOn) {
  const due = draft.replyDays ? addDays(filedOn, draft.replyDays) : null;
  const appealBy = due && draft.appealDays ? addDays(due, draft.appealDays) : null;
  const body = {};
  for (const l of draft.langs) {
    const A = appealLabels(l);
    const office = draft.office[l] ?? draft.office.en;
    const v = { office, filed: formatDate(filedOn, l), days: draft.replyDays ?? '30' };
    // The appeal goes to the officer above the PIO, so the "To" line names
    // only the office, not the PIO.
    const officeOnly = office.replace(/^[^,]*(Public Information Officer|ಸಾರ್ವಜನಿಕ ಮಾಹಿತಿ ಅಧಿಕಾರಿ|लोक सूचना अधिकारी)[^,]*,\s*/, '');
    body[l] = {
      title: A.title,
      to: fill(A.to, { ...v, office: officeOnly }),
      facts: fill(A.facts, v),
      prayer: A.prayer,
      attached: A.attached,
      sought: A.sought,
    };
  }
  return { kind: 'first_appeal', filedOn, replyDue: due, appealBy, body, draft };
}

export function renderAppealText(appeal, lang = 'en') {
  const b = appeal.body[lang] ?? appeal.body.en;
  const d = appeal.draft;
  const L = labels(lang);
  const lines = [b.title, '', b.to, '', `${L.name}: ${d.applicant.name || '________'}`, `${L.address}: ${d.applicant.address || '________'}`, '', b.facts, '', b.sought];
  d.points.forEach((p, i) => lines.push(`   ${i + 1}) ${p.text[lang] ?? p.text.en}`));
  lines.push('', b.prayer, '', b.attached, '', `${L.date}: ________`, `${L.sign}: ________`);
  return lines.join('\n');
}
