import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixDomainWords } from '../public/shared/lexicon.js';
import { classify } from '../public/shared/drafter.js';
import { start, handle } from '../public/shared/flow.js';

test('e-Khata misheard as "ಈಗ ಅರ್ಥ" is fixed only in context', () => {
  assert.equal(fixDomainWords('ನಮ್ಮ ಮನೆಗೆ ಈಗ ಅರ್ಥ ಮಾಡಿಸಬೇಕು'), 'ನಮ್ಮ ಮನೆಗೆ ಇ-ಖಾತಾ ಮಾಡಿಸಬೇಕು');
  assert.equal(fixDomainWords('ನನಗೆ ಈಗ ಅರ್ಥ ಆಗುತ್ತಿಲ್ಲ'), 'ನನಗೆ ಈಗ ಅರ್ಥ ಆಗುತ್ತಿಲ್ಲ');
  assert.equal(classify(fixDomainWords('ನಮ್ಮ ಮನೆಗೆ ಈಗ ಅರ್ಥ ಮಾಡಿಸಬೇಕು')), 'e_khata');
});

test('a routed request never asks which office', () => {
  let st = start('kn').state;
  const route = { caseId: 'generic', fixed: 'ಪಹಣಿಯಲ್ಲಿ ಹೆಸರು ತಪ್ಪಾಗಿದೆ', department: { kn: 'ಕಂದಾಯ ಇಲಾಖೆ', en: 'Revenue Department' }, needs: ['ಪಹಣಿ ಪ್ರತಿ'] };
  const r = handle(st, { text: 'ನನ್ನ ಪಹಣಿಯಲ್ಲಿ ಹೆಸರು ತಪ್ಪಾಗಿದೆ' }, { route });
  assert.equal(r.state.stage, 'ask_place');
  assert.equal(r.state.data.officeText, 'ಕಂದಾಯ ಇಲಾಖೆ');
  assert.ok(r.say.join(' ').includes('ಖಚಿತಪಡಿಸಿ'));
});
