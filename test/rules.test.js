import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRules, sourceList } from '../src/rules.js';
import { legalBasics, factValue } from '../public/shared/drafter.js';
import { OFFICES } from '../public/shared/cases.js';

const rules = loadRules({ fresh: true });

test('every fact has a statement, a law reference, a source URL and a verified flag', () => {
  for (const [file, doc] of Object.entries(rules)) {
    for (const [id, f] of Object.entries(doc.facts)) {
      assert.ok(f.text_en && f.text_en.length > 10, `${file}.${id} text_en`);
      assert.ok(f.law, `${file}.${id} law`);
      assert.match(f.source_url, /^https:\/\//, `${file}.${id} source_url`);
      assert.equal(typeof f.verified, 'boolean', `${file}.${id} verified`);
    }
  }
});

test('core deadlines come from the RTI Act and are verified', () => {
  const b = legalBasics(rules);
  assert.equal(b.replyDays, 30);
  assert.equal(b.lifeHours, 48);
  assert.equal(b.appealDays, 30);
  for (const id of ['reply_days', 'life_liberty_hours', 'first_appeal_days', 'bpl_no_fee', 'deemed_refusal', 'free_if_late']) {
    assert.equal(rules.central.facts[id].verified, true, id);
  }
});

test('the Karnataka fee and the payment modes printed on the form are verified', () => {
  const b = legalBasics(rules);
  assert.equal(b.fee, 10);
  assert.equal(rules.karnataka.facts.ka_application_fee.verified, true);
  assert.equal(rules.karnataka.facts.ka_payment_modes_form_a.verified, true);
  assert.deepEqual(b.feeModes, ['Indian Postal Order (IPO)', 'Demand Draft (DD)', 'Cash']);
});

test('section numbers written into the templates match the rules file', () => {
  // The drafter's fixed wording cites s.6(1), 7(2), 7(5), 7(6) and 19(1).
  const law = (id) => rules.central.facts[id].law;
  assert.match(law('application_languages'), /6\(1\)/);
  assert.match(law('deemed_refusal'), /7\(2\)/);
  assert.match(law('bpl_no_fee'), /7\(5\)/);
  assert.match(law('free_if_late'), /7\(6\)/);
  assert.match(law('first_appeal_days'), /19\(1\)/);
});

test('every office used by a case points at a fact in the authorities file', () => {
  for (const [key, o] of Object.entries(OFFICES)) {
    if (o.fact === null) continue;
    assert.ok(rules.authorities.facts[o.fact], `${key} -> ${o.fact}`);
  }
});

test('unverified facts are marked, not hidden', () => {
  const unverified = sourceList(rules).filter((s) => !s.verified).map((s) => s.id);
  assert.ok(unverified.includes('ka_bpl_exemption'));
  assert.ok(unverified.includes('auth_bengaluru_civic'));
});

test('factValue returns the fallback for a missing fact', () => {
  assert.equal(factValue(rules, 'central', 'no_such_fact', 'x'), 'x');
});
