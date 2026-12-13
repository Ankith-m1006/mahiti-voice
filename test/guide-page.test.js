import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, parseRules, checkEligibility, onPage, groundRead, readSchemesPlain } from '../extension/lib/formkit.js';

test('amounts as people say and pages write them', () => {
  assert.equal(parseAmount('₹2,50,000'), 250000);
  assert.equal(parseAmount('2.5 lakh'), 250000);
  assert.equal(parseAmount('ಎರಡು ಲಕ್ಷ'), 200000);
  assert.equal(parseAmount('ಎರಡೂವರೆ ಲಕ್ಷ'), 250000);
  assert.equal(parseAmount('50 ಸಾವಿರ'), 50000);
  assert.equal(parseAmount('ಐವತ್ತು ಸಾವಿರ'), 50000);
  assert.equal(parseAmount('दो लाख'), 200000);
  assert.equal(parseAmount('nothing'), null);
});

test('rules from "who can apply" lines', () => {
  const r1 = parseRules('Students in Class 9 or Class 10 from SC or ST families with annual family income below ₹2,50,000.');
  assert.deepEqual(r1.categories.sort(), ['sc', 'st']);
  assert.deepEqual(r1.levels.sort(), ['class10', 'class9']);
  assert.equal(r1.maxIncome, 250000);
  const r2 = parseRules('Girl students in degree courses who scored at least 60% in PUC. Any category. Annual family income below ₹6 lakh.');
  assert.equal(r2.gender, 'female');
  assert.deepEqual(r2.categories, []);
  assert.ok(r2.levels.includes('degree'));
  assert.equal(r2.maxIncome, 600000);
  assert.match(r2.unchecked[0], /60%/);
});

test('eligibility says maybe or no with the reason, never yes', () => {
  const r = parseRules('Students in PUC, degree or diploma courses from SC, ST or OBC families with annual family income below ₹2,50,000.');
  assert.deepEqual(checkEligibility(r, { category: 'obc', level: 'degree', gender: 'female', income: 200000 }), { status: 'maybe', reasons: [], unchecked: [] });
  assert.deepEqual(checkEligibility(r, { category: 'general', level: 'degree', income: 200000 }).reasons, ['category']);
  assert.deepEqual(checkEligibility(r, { category: 'sc', level: 'degree', income: 300000 }).reasons, ['income']);
  const girls = parseRules('Girl students in degree courses. Any category. Annual family income below ₹6 lakh.');
  assert.deepEqual(checkEligibility(girls, { gender: 'male', level: 'degree', income: 100000 }).reasons, ['gender']);
});

test('grounding drops anything that is not on the cited page lines', () => {
  const blocks = [
    { id: 'b1', tag: 'h1', text: 'Demo Scholarship Portal' },
    { id: 'b2', tag: 'h2', text: 'Post-Matric Scholarship (Demo)' },
    { id: 'b3', tag: 'p', text: 'Last date to apply: 15 February 2027' },
    { id: 'b4', tag: 'li', text: 'Income certificate' },
  ];
  assert.ok(onPage('15 February 2027', blocks[2].text));
  assert.ok(!onPage('31 March 2027', blocks[2].text));
  const g = groundRead({
    portal: { name: 'Demo Scholarship Portal', source: ['b1'] },
    schemes: [
      { name: 'Post-Matric Scholarship (Demo)', deadline: '15 February 2027', amount: '₹50,000', documents: ['Income certificate', 'Ration card'], source: ['b2', 'b3', 'b4'] },
      { name: 'Invented Scheme', source: ['b2'] },
      { name: 'Post-Matric Scholarship (Demo)', source: ['b99'] },
    ],
  }, blocks);
  assert.equal(g.schemes.length, 1);
  assert.equal(g.schemes[0].deadline, '15 February 2027');
  assert.equal(g.schemes[0].amount, null); // not on the page
  assert.deepEqual(g.schemes[0].documents, ['Income certificate']);
  assert.equal(g.portal.name, 'Demo Scholarship Portal');
});

test('plain reader finds schemes, deadlines and documents without a model', () => {
  const blocks = [
    { id: 'b1', tag: 'h1', text: 'Demo Scholarship Portal' },
    { id: 'b2', tag: 'h2', text: 'Merit Scholarship for Girls (Demo)' },
    { id: 'b3', tag: 'p', text: 'Who can apply: Girl students in degree courses.' },
    { id: 'b4', tag: 'p', text: 'Last date to apply: 28 February 2027' },
    { id: 'b5', tag: 'p', text: 'Documents needed:' },
    { id: 'b6', tag: 'li', text: 'Aadhaar card' },
    { id: 'b7', tag: 'li', text: 'PUC marks card' },
    { id: 'b8', tag: 'h2', text: 'Apply online' },
    { id: 'b9', tag: 'li', text: 'Not a document' },
  ];
  const r = readSchemesPlain(blocks);
  assert.equal(r.schemes.length, 1);
  assert.equal(r.schemes[0].deadline, '28 February 2027');
  assert.deepEqual(r.schemes[0].documents, ['Aadhaar card', 'PUC marks card']);
});

test('page reader: model facts are grounded; a model inventing a scheme or a date is ignored', async () => {
  const { readPage } = await import('../src/pageread.js');
  const blocks = [
    { id: 'b1', tag: 'h1', text: 'Demo Scholarship Portal' },
    { id: 'b2', tag: 'h2', text: 'Post-Matric Scholarship (Demo)' },
    { id: 'b3', tag: 'p', text: 'Who can apply: Students in PUC, degree or diploma courses from SC, ST or OBC families with annual family income below ₹2,50,000.' },
    { id: 'b4', tag: 'p', text: 'Last date to apply: 15 February 2027' },
    { id: 'b5', tag: 'p', text: 'Documents needed:' },
    { id: 'b6', tag: 'li', text: 'Income certificate' },
  ];
  process.env.OPENAI_API_KEY = 'test';
  const model = {
    portal: { name: 'Demo Scholarship Portal', name_kn: 'ಡೆಮೊ ವಿದ್ಯಾರ್ಥಿ ವೇತನ ಪೋರ್ಟಲ್', source: ['b1'] },
    schemes: [
      { name: 'Post-Matric Scholarship (Demo)', name_kn: 'ಮೆಟ್ರಿಕ್ ನಂತರದ ವಿದ್ಯಾರ್ಥಿ ವೇತನ', who: 'Students in PUC, degree or diploma courses from SC, ST or OBC families with annual family income below ₹2,50,000.', who_kn: 'ಪಿಯುಸಿ...', deadline: '31 March 2027', documents: ['Income certificate'], documents_kn: ['ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ'], source: ['b2', 'b3', 'b4', 'b6'] },
      { name: 'Free Laptop Scheme', source: ['b2'] },
    ],
  };
  const fetchImpl = async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(model) } }] }));
  const r = await readPage(blocks, { fetchImpl });
  delete process.env.OPENAI_API_KEY;
  assert.equal(r.engine, 'model+grounded');
  assert.equal(r.schemes.length, 1);
  assert.equal(r.schemes[0].deadline, '15 February 2027'); // the model's wrong date is dropped; the page's own date is used
  assert.deepEqual(r.schemes[0].documents_kn, ['ಆದಾಯ ಪ್ರಮಾಣಪತ್ರ']);
  assert.equal(r.schemes[0].rules.maxIncome, 250000);
  const plain = await readPage(blocks);
  assert.equal(plain.engine, 'plain');
  assert.equal(plain.schemes[0].deadline, '15 February 2027');
});

test('spoken category and course answers', async () => {
  const { matchCategory, matchLevel } = await import('../extension/lib/formkit.js');
  assert.equal(matchCategory('ಎಸ್‌ಸಿ'), 'sc');
  assert.equal(matchCategory('OBC'), 'obc');
  assert.equal(matchCategory('ಸಾಮಾನ್ಯ'), 'general');
  assert.equal(matchLevel('ಡಿಗ್ರಿ'), 'degree');
  assert.equal(matchLevel('ಪಿಯುಸಿ'), 'puc');
  assert.equal(matchLevel('10ನೇ ತರಗತಿ'), 'class10');
  assert.equal(matchLevel('class 9'), 'class9');
});

test('guarantee-style rules: woman head of family, no income tax, graduates', () => {
  const gl = parseRules('The woman head of the family named on the ration card. Not eligible if she or her husband pays income tax or files GST returns.');
  assert.equal(gl.gender, 'female');
  assert.equal(gl.noTax, true);
  assert.deepEqual(checkEligibility(gl, { gender: 'female', taxpayer: true }).reasons, ['tax']);
  assert.equal(checkEligibility(gl, { gender: 'female', taxpayer: false }).status, 'maybe');
  const yn = parseRules('Graduates and diploma holders who have not found a job for 6 months after their results.');
  assert.deepEqual(yn.levels.sort(), ['degree', 'diploma']);
  assert.match(yn.unchecked[0], /not found a job/);
});

test('rules come from the full page line even if the model shortens "who can apply"', async () => {
  const { readPage } = await import('../src/pageread.js');
  const blocks = [
    { id: 'b1', tag: 'h1', text: 'Guarantee Schemes Help Desk' },
    { id: 'b2', tag: 'h2', text: 'Gruha Lakshmi (Demo)' },
    { id: 'b3', tag: 'p', text: 'Who can apply: The woman head of the family named on the ration card. Not eligible if she or her husband pays income tax or files GST returns.' },
  ];
  process.env.OPENAI_API_KEY = 'test';
  const model = { portal: { name: 'Guarantee Schemes Help Desk', source: ['b1'] }, schemes: [{ name: 'Gruha Lakshmi (Demo)', who: 'The woman head of the family named on the ration card.', source: ['b2', 'b3'] }] };
  const r = await readPage(blocks, { fetchImpl: async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(model) } }] })) });
  delete process.env.OPENAI_API_KEY;
  assert.equal(r.schemes[0].rules.noTax, true);
  assert.equal(r.schemes[0].rules.gender, 'female');
});
