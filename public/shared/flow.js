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
import { isCommand, pickCommand, detectLanguageSwitch, normalise, wordCount } from './lexicon.js';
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
      const caseId = classify(text);
      const data = { ...d, question: text, caseId };
      const restate = caseId === 'generic'
        ? s(state, 'restateGeneric', { q: text })
        : s(state, 'restateCase', { topic: CASES[caseId].topic[state.lang] });
      const next = advance(state, { data, stage: caseId === 'generic' ? 'ask_office' : 'ask_place' });
      return { state: next, say: [restate, ...promptFor(next)], effects: [] };
    }

    case 'ask_office': {
      const next = advance(state, { data: { ...d, officeText: text }, stage: 'ask_place' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_place': {
      const next = advance(state, { data: { ...d, place: text }, stage: 'confirm_place' });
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
      const next = advance(state, { data: { ...d, period: text }, stage: 'ask_name' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_name': {
      const next = advance(state, { data: { ...d, name: text }, stage: 'ask_address' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_address': {
      const next = advance(state, { data: { ...d, address: text }, stage: 'ask_bpl' });
      return { state: next, say: promptFor(next), effects: [] };
    }

    case 'ask_bpl': {
      let bpl = null;
      if (isCommand(text, 'yes')) bpl = true;
      else if (isCommand(text, 'no')) bpl = false;
      if (bpl === null) return failed(state, 'yesOrNo');
      const data = { ...d, bpl };
      const draft = buildDraft({ ...data, lang: state.lang, today: ctx.today }, ctx.rules);
      const next = advance(state, { data, draft, stage: 'review', reviewIndex: 0, reviewMode: 'cmd' });
      const header = s(next, 'readHeader', { office: draft.office[state.lang], subject: draft.subject[state.lang] });
      return { state: next, say: [s(state, 'draftReady'), header, pointLine(next, 0)], effects: ['draftReady'] };
    }

    case 'review':
      return review(state, text, ctx);

    case 'final':
      return { state, say: [finalLine(state)], effects: ['final'] };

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
