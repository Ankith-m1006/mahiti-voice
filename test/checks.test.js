import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRules } from '../src/rules.js';
import { buildDraft, checkDraft, addPoint, editPoint } from '../public/shared/drafter.js';
import { start, handle } from '../public/shared/flow.js';

const rules = loadRules();
const base = { question: 'I need the records for the road repair in our ward', place: 'Ward 12, Jayanagar, Bengaluru', period: '2026', name: 'Asha', address: 'Home', bpl: false, today: '2026-12-13', lang: 'en' };
const codes = (d) => checkDraft(d, rules).map((w) => w.code);

test('every built-in template passes the Rule 14 checks', () => {
  for (const q of ['road repair in our ward', 'my ration card is pending', 'my pension stopped', 'school mid day meal', 'crop insurance claim not paid']) {
    assert.deepEqual(codes(buildDraft({ ...base, question: q }, rules)), [], q);
  }
});

test('over 150 words warns with the count', () => {
  let d = buildDraft(base, rules);
  d = addPoint(d, 'word '.repeat(120));
  const w = checkDraft(d, rules);
  assert.equal(w[0].code, 'tooLong');
  assert.equal(w[0].rule, 'Rule 14');
  assert.ok(w[0].vars.n > 150);
});

test('an added point about another subject, a why question, and a central office are flagged', () => {
  const d = buildDraft(base, rules);
  assert.ok(codes(addPoint(d, 'Status of my ration card application')).includes('twoSubjects'));
  assert.ok(codes(editPoint(d, 0, 'Why was the road not repaired')).includes('whyQuestion'));
  assert.ok(codes(editPoint(d, 0, 'ರಸ್ತೆ ಯಾಕೆ ಸರಿ ಮಾಡಿಲ್ಲ')).includes('whyQuestion'));
  const g = buildDraft({ ...base, question: 'delay in my passport application', caseId: 'generic', officeKey: 'user_named', officeText: 'Regional Passport Office' }, rules);
  assert.ok(codes(g).includes('centralBody'));
});

test('done warns once with the rule, then makes the PDF on the second done', () => {
  let r = start('en');
  for (const t of ['I need the records for the road repair in our ward', 'Ward 12, Bengaluru', 'yes', '2026', 'Asha', 'Home', 'no', 'change', 'Why is the road still broken']) r = handle(r.state, { text: t }, { rules, today: '2026-12-13' });
  r = handle(r.state, { text: 'done' }, { rules });
  assert.equal(r.state.stage, 'review');
  assert.ok(r.effects.includes('warnings'));
  assert.match(r.say.join(' '), /2\(f\)/);
  r = handle(r.state, { text: 'done' }, { rules });
  assert.equal(r.state.stage, 'final');
});
