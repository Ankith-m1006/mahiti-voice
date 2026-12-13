// The voice conversation as a pure state machine.
//   start(lang)                      -> { state, say, effects }
//   handle(state, input, ctx)        -> { state, say, effects }
// input = { text, confidence? }  (confidence from the speech engine, 0..1)
// ctx   = { rules, today? }
// `say` is a list of lines to speak and show, in state.lang.
// `effects` tells the UI what else to do: showText, stopSpeaking, final.
// No browser APIs here, so the whole flow runs in tests.

import { SAY, t } from './i18n.js';
import { CASES } from './cases.js';
import {
  isCommand, pickCommand, detectLanguageSwitch, normalise, wordCount,
  hasWardWord, spokenNumbers, wardNumber, wardDigits, parseFieldEdit, selfCorrected, fixDomainWords,
} from './lexicon.js';
import {
  classify, officeOptions, officeShort, buildDraft, editPoint, removePoint, addPoint, formatDate, checkDraft,
} from './drafter.js';

const LOW_CONFIDENCE = 0.45;
// Stages where the answer is a short yes/no/choice: never second-guess those.
const SHORT_ANSWER_STAGES = new Set(['confirm_heard', 'confirm_place', 'choose_office', 'ask_bpl', 'review']);

function fresh(lang) {
  return {
    lang,
    stage: 'ask_question',
    data: {},
    draft: null,
    reviewIndex: 0,
    reviewMode: 'cmd',
    fails: 0,
    pending: null,
    options: null,
    history: [],
  };
}

export function start(lang = 'kn') {
  const state = fresh(lang);
  return { state, say: [t(SAY, 'greet', lang)], effects: [] };
}

function snapshot(state) {
  const { history, ...rest } = state;
  return JSON.parse(JSON.stringify(rest));
}

// Move to a new stage, remembering where we were for "go back".
function advance(state, patch) {
  return { ...state, ...patch, fails: 0, pending: null, history: [...state.history, snapshot(state)] };
}

function s(state, key, vars) {
  return t(SAY, key, state.lang, vars);
}

// The question for the current stage, used after "go back", language
// switch, and failed attempts.
export function promptFor(state) {
  const d = state.data;
  switch (state.stage) {
    case 'ask_question': return [s(state, 'greet')];
    case 'confirm_heard': return [s(state, 'didYouMean', { t: state.pending })];
    case 'ask_office': return [s(state, 'askOffice')];
    case 'ask_place': return [s(state, (CASES[d.caseId] ?? CASES.generic).askPlace)];
    case 'confirm_place': return [s(state, 'confirmPlace', { place: d.place })];
    case 'choose_office': return [s(state, 'chooseOffice', {
      a: officeShort(state.options[0], state.lang, { office: d.officeText, place: d.place }),
      b: officeShort(state.options[1], state.lang, { office: d.officeText, place: d.place }),
    })];
    case 'ask_period': return [s(state, 'askPeriod')];
    case 'ask_name': return [s(state, 'askName')];
    case 'ask_address': return [s(state, 'askAddress')];
    case 'ask_bpl': return [s(state, 'askBpl')];
    case 'review': return reviewPrompt(state);
    case 'final': return [finalLine(state)];
    default: return [];
  }
}

function reviewPrompt(state) {
  if (state.reviewMode === 'field') return [s(state, 'askField', { field: fieldName(state, state.pendingField) })];
  if (state.reviewMode === 'change') return [s(state, 'askChange', { n: state.reviewIndex + 1 })];
  if (state.reviewMode === 'add') return [s(state, 'askAdd')];
  if (state.reviewIndex >= state.draft.points.length) return [s(state, 'allRead')];
  return [pointLine(state, state.reviewIndex)];
}

function pointLine(state, i) {
  const p = state.draft.points[i];
  return s(state, 'readPoint', { n: i + 1, text: p.text[state.lang] ?? p.text.en });
}

function finalLine(state) {
  const d = state.draft;
  return s(state, 'final', { days: d.replyDays ?? '', date: d.dueDate ? formatDate(d.dueDate, state.lang) : '' });
}

function failed(state, key = 'notHeard') {
  const fails = state.fails + 1;
  const say = [s(state, key)];
  const effects = [];
  if (fails >= 2) {
    say.push(s(state, 'offerText'));
    effects.push('showText');
  }
  return { state: { ...state, fails }, say, effects };
}

// Global commands work at every stage.
function globalCommand(state, text) {
  const lang = detectLanguageSwitch(text);
  if (lang) {
    const next = { ...state, lang };
    return { state: next, say: [t(SAY, 'langSwitched', lang), ...promptFor(next)], effects: ['langChanged'] };
  }
  if (isCommand(text, 'restart', 5)) {
    const r = start(state.lang);
    return { state: r.state, say: [s(state, 'restart'), ...r.say], effects: [] };
  }
  if (isCommand(text, 'stop', 2)) {
    return { state, say: [], effects: ['stopSpeaking'] };
  }
  if (isCommand(text, 'back', 3) && state.history.length) {
    const prev = state.history[state.history.length - 1];
    const next = { ...prev, history: state.history.slice(0, -1) };
    return { state: next, say: [s(state, 'wentBack'), ...promptFor(next)], effects: [] };
  }
  return null;
}

export function handle(state, input, ctx = {}) {
  const text = normalise(input?.text ?? '');
  const confidence = typeof input?.confidence === 'number' ? input.confidence : 1;

  if (!text) return failed(state);

  const g = globalCommand(state, text);
  if (g) return g;

  // A low-confidence long answer is read back before we use it.
  if (!SHORT_ANSWER_STAGES.has(state.stage) && confidence > 0 && confidence < LOW_CONFIDENCE) {
    const next = { ...state, stage: 'confirm_heard', pending: text, resume: state.stage };
    return { state: next, say: [s(state, 'didYouMean', { t: text })], effects: [] };
  }

  return step(state, text, ctx);
}

function step(state, text, ctx) {
  const d = state.data;
  switch (state.stage) {
    case 'confirm_heard': {
      if (isCommand(text, 'yes')) {
        const back = { ...state, stage: state.resume, pending: null };
        return step(back, state.pending, ctx);
      }
      if (isCommand(text, 'no')) {
        const back = { ...state, stage: state.resume, pending: null };
        return { state: back, say: [s(state, 'sayAgain'), ...promptFor(back)], effects: [] };
      }
      return failed(state, 'yesOrNo');
    }

    case 'ask_question': {
      if (wordCount(text) < 2) return failed(state);
      text = fixDomainWords(text);
      const route = ctx.route ?? null;
      let caseId = classify(text);
      if (caseId === 'generic' && route && CASES[route.caseId]?.points) caseId = route.caseId;
      if (route?.fixed && caseId !== 'generic' && classify(text) === 'generic') text = route.fixed;
      const dept = route?.department?.[state.lang === 'kn' ? 'kn' : 'en'] || route?.department?.en || '';
      const data = { ...d, question: text, caseId, ...(caseId === 'generic' && dept ? { officeText: dept } : {}) };
      const say = [caseId === 'generic'
        ? s(state, 'restateGeneric', { q: route?.fixed || text })
        : s(state, 'restateCase', { topic: CASES[caseId].topic[state.lang] })];
      if (dept) say.push(s(state, 'routeDept', { dept }));
      if (route?.needs?.length) say.push(s(state, 'routeNeeds', { list: route.needs.join('; ') }));
      if (dept || route?.needs?.length) say.push(s(state, 'routeRti'));
      // Mahiti finds the office itself; it asks only when it could not.
      // Mahiti never asks which department; it works it out from the place.
      const next = advance(state, { data, stage: 'ask_place' });
      return { state: next, say: [...say, ...promptFor(next)], effects: [] };
    }

    case 'ask_office': {
      const next = advance(state, { data: { ...d, officeText: text }, stage: 'ask_place' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_place': {
      const next = advance(state, { data: { ...d, place: wardDigits(selfCorrected(text)) }, stage: 'confirm_place' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'confirm_place': {
      if (isCommand(text, 'no')) {
        const next = { ...state, stage: 'ask_place', fails: 0 };
        return { state: next, say: [s(state, 'placeAgain')], effects: [] };
      }
      if (!isCommand(text, 'yes')) return failed(state, 'yesOrNo');
      const options = officeOptions(d.caseId, d.place);
      if (options.length > 1) {
        const next = advance(state, { stage: 'choose_office', options });
        return { state: next, say: promptFor(next), effects: [] };
      }
      const next = advance(state, { data: { ...d, officeKey: options[0] }, stage: 'ask_period' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'choose_office': {
      const pick = pickCommand(text, ['second', 'first']);
      if (!pick) return failed(state, 'firstOrSecond');
      const officeKey = state.options[pick === 'first' ? 0 : 1];
      const next = advance(state, { data: { ...d, officeKey }, stage: 'ask_period', options: null });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_period': {
      const next = advance(state, { data: { ...d, period: selfCorrected(text) }, stage: 'ask_name' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_name': {
      const next = advance(state, { data: { ...d, name: selfCorrected(text) }, stage: 'ask_address' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_address': {
      const next = advance(state, { data: { ...d, address: text }, stage: 'ask_bpl' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_bpl': {
      let bpl = null;
      // "ಇದೆ" / "है" / "I have" answer "do you have a card?" as yes.
      if (isCommand(text, 'no')) bpl = false;
      else if (isCommand(text, 'yes') || (wordCount(text) <= 4 && /ಇದೆ|ಇದೆಯೆ|\bhai\b|है|\bhave\b/i.test(text))) bpl = true;
      if (bpl === null) return failed(state, 'yesOrNo');
      const data = { ...d, bpl };
      const draft = buildDraft({ ...data, lang: state.lang, today: ctx.today }, ctx.rules);
      const next = advance(state, { data, draft, stage: 'review', reviewIndex: 0, reviewMode: 'cmd' });
      const header = s(next, 'readHeader', { office: draft.office[state.lang], subject: draft.subject[state.lang] });
      return { state: next, say: [s(state, 'draftReady'), header, pointLine(next, 0)], effects: ['draftReady'] };
    }

    case 'review':
      return review(state, text, ctx);

    case 'final': {
      const edit = fieldEdit(state, text, ctx);
      if (edit) return edit;
      return { state, say: [finalLine(state)], effects: ['final'] };
    }

    default:
      return failed(state);
  }
}

function review(state, text, ctx = {}) {
  const i = state.reviewIndex;
  if (state.reviewMode === 'change') {
    const draft = editPoint(state.draft, i, text);
    const next = { ...state, draft, reviewMode: 'cmd', reviewIndex: i + 1 };
    return { state: next, say: [s(state, 'changed'), ...reviewPrompt(next)], effects: ['draftChanged'] };
  }
  if (state.reviewMode === 'add') {
    const draft = addPoint(state.draft, text);
    const next = { ...state, draft, reviewMode: 'cmd', reviewIndex: draft.points.length };
    return { state: next, say: [s(state, 'added'), ...reviewPrompt(next)], effects: ['draftChanged'] };
  }

  if (state.reviewMode === 'field') {
    const r = applyField(state, state.pendingField, text, ctx);
    if (r) return r;
    return { state: { ...state, reviewMode: 'cmd', pendingField: null }, say: [s(state, 'fieldUnchanged'), ...reviewPrompt({ ...state, reviewMode: 'cmd' })], effects: [] };
  }

  // A named field ("ವಾರ್ಡ್ 12 ಅಲ್ಲ, ವಾರ್ಡ್ 14", "change the place to Gubbi")
  // is checked before the command words, so "ಸರಿ, ವಾರ್ಡ್ 14" is an edit.
  const edit = fieldEdit(state, text, ctx);
  if (edit) return edit;

  const atEnd = i >= state.draft.points.length;
  const cmd = pickCommand(text, ['done', 'remove', 'change', 'add', 'ok']);
  switch (cmd) {
    case 'done': {
      // Warn once (Rule 14 and friends), never block.
      const warnings = checkDraft(state.draft, ctx.rules);
      if (warnings.length && !state.warned) {
        const next = { ...state, warned: true };
        const say = [s(state, 'warnIntro', { n: warnings.length }), ...warnings.map((w) => s(state, `warn_${w.code}`, w.vars)), s(state, 'warnDoneAgain')];
        return { state: next, say, effects: ['warnings'], warnings };
      }
      const next = advance(state, { stage: 'final' });
      return { state: next, say: [finalLine(next)], effects: ['final'] };
    }
    case 'remove': {
      if (atEnd) return { state, say: [s(state, 'reviewHelp')], effects: [] };
      if (state.draft.points.length <= 1) return { state, say: [s(state, 'keepOne'), ...reviewPrompt(state)], effects: [] };
      const draft = removePoint(state.draft, i);
      const next = { ...state, draft };
      return { state: next, say: [s(state, 'removed'), ...reviewPrompt(next)], effects: ['draftChanged'] };
    }
    case 'change': {
      if (atEnd) return { state, say: [s(state, 'reviewHelp')], effects: [] };
      const next = { ...state, reviewMode: 'change' };
      return { state: next, say: reviewPrompt(next), effects: [] };
    }
    case 'add': {
      const next = { ...state, reviewMode: 'add' };
      return { state: next, say: reviewPrompt(next), effects: [] };
    }
    case 'ok': {
      if (atEnd) return { state, say: [s(state, 'allRead')], effects: [] };
      const next = { ...state, reviewIndex: i + 1 };
      return { state: next, say: reviewPrompt(next), effects: [] };
    }
    default:
      return { state, say: [s(state, 'reviewHelp')], effects: [] };
  }
}

// Jump to a point from the screen (tap on a point).
export function focusPoint(state, index) {
  if (state.stage !== 'review') return { state, say: [], effects: [] };
  const next = { ...state, reviewIndex: index, reviewMode: 'cmd' };
  return { state: next, say: reviewPrompt(next), effects: [] };
}

// ---- voice edits of the form's fields, any time in review or final ------

const WARD_WORD = { en: 'Ward', kn: 'ವಾರ್ಡ್', hi: 'वार्ड' };

function fieldName(state, field) {
  return t(SAY, `field_${field}`, state.lang);
}

// Returns a handled result, or null when the text names no field.
function fieldEdit(state, text, ctx) {
  if (hasWardWord(text)) {
    const nums = spokenNumbers(text).filter((n) => n >= 1 && n <= 400);
    if (nums.length) {
      const cur = wardNumber(state.data.place ?? '');
      const pick = [...nums].reverse().find((n) => n !== cur);
      if (pick === undefined) return { state, say: [s(state, 'wardSame', { n: cur }), ...promptFor(state)], effects: [] };
      return applyWard(state, cur, pick, ctx);
    }
  }
  const p = parseFieldEdit(text);
  if (!p) return null;
  if (!p.value) {
    if (p.field === 'bpl') return null;
    const next = { ...state, reviewMode: 'field', pendingField: p.field };
    return { state: next, say: reviewPrompt(next), effects: [] };
  }
  return applyField(state, p.field, p.value, ctx);
}

function swapWard(text, from, to, lang) {
  const src = String(text ?? '');
  if (from !== null && from !== undefined) {
    const re = new RegExp(`((?:ward|ವಾರ್ಡ್|ವಾರ್ಡು|वार्ड)\\s*(?:no\\.?|number|ನಂಬರ್|ನಂಬರು|ನಂ\\.?|ಸಂಖ್ಯೆ|नंबर|नं\\.?)?\\s*)${from}(?!\\d)`, 'i');
    if (re.test(src)) return src.replace(re, `$1${to}`);
  }
  return null;
}

function applyWard(state, from, to, ctx) {
  const d = state.data;
  const place = swapWard(d.place, from, to, state.lang) ?? `${WARD_WORD[state.lang] ?? 'Ward'} ${to}, ${d.place}`;
  const question = swapWard(d.question, from, to, state.lang) ?? d.question;
  const data = { ...d, place, question };
  return rebuilt(state, data, ctx, { field: 'ward', from: from === null ? '' : String(from), to: String(to) },
    s(state, 'wardChanged', { n: to }));
}

function applyField(state, field, value, ctx) {
  const d = state.data;
  const v = normalise(value);
  if (!v) return null;
  let data;
  let from;
  let to = v;
  switch (field) {
    case 'name': from = d.name; data = { ...d, name: v }; break;
    case 'address': from = d.address; data = { ...d, address: v }; break;
    case 'period': from = d.period; data = { ...d, period: v }; break;
    case 'place': from = d.place; to = wardDigits(v); data = { ...d, place: to }; break;
    case 'bpl': {
      const yes = isCommand(v, 'yes', 6) || /ಇದೆ|है|have/.test(v);
      const no = isCommand(v, 'no', 6);
      if (yes === no) return null;
      from = String(!!d.bpl); to = String(yes); data = { ...d, bpl: yes };
      break;
    }
    default: return null;
  }
  if (from === to) return { state: { ...state, reviewMode: 'cmd', pendingField: null }, say: [s(state, 'fieldSame'), ...promptFor({ ...state, reviewMode: 'cmd' })], effects: [] };
  return rebuilt(state, data, ctx, { field, from: from ?? '', to },
    s(state, 'fieldChanged', { field: fieldName(state, field), v: field === 'bpl' ? '' : to }));
}

// Rebuild the draft from the new answers, keeping the points as the user
// left them, the point being read, and the saved request's id.
function rebuilt(state, data, ctx, change, line) {
  const old = state.draft;
  const options = officeOptions(data.caseId, data.place);
  const officeKey = data.caseId === 'generic' || options.includes(data.officeKey) ? data.officeKey : options[0];
  const nd = { ...data, officeKey };
  const fresh = buildDraft({ ...nd, lang: state.lang, today: old.createdOn }, ctx.rules);
  const points = old.points.map((p) => (p.edited ? p : {
    ...p,
    text: Object.fromEntries(Object.entries(p.text).map(([l, tx]) => [l, old.question && fresh.question ? tx.split(old.question).join(fresh.question) : tx])),
  }));
  const draft = {
    ...fresh,
    points,
    id: old.id,
    subject: old.drafter && old.drafter !== 'rules' ? old.subject : fresh.subject,
    drafter: old.drafter,
  };
  const next = { ...state, data: nd, draft, reviewMode: 'cmd', pendingField: null, warned: false };
  const after = state.stage === 'final' ? [finalLine(next)] : reviewPrompt(next);
  return { state: next, say: [line, ...after], effects: ['fieldChanged', 'draftChanged'], change };
}
