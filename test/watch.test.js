import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isWorkingDay, addWorkingDays, workingDaysLate, sakalaCompensation, sakalaService, readStatus } from '../extension/lib/formkit.js';

const sakala = JSON.parse(readFileSync(new URL('../rules/sakala.json', import.meta.url), 'utf8'));
const scale = sakala.facts.sakala_compensation_scale.value;

test('Karnataka working days: Sundays and 2nd/4th Saturdays are off', () => {
  assert.equal(isWorkingDay('2026-12-13'), false); // Sunday
  assert.equal(isWorkingDay('2026-12-12'), false); // 2nd Saturday
  assert.equal(isWorkingDay('2026-12-05'), true); // 1st Saturday
  assert.equal(isWorkingDay('2026-12-26'), false); // 4th Saturday
  // From Mon 2 Nov: Sat 7 and Sat 21 count, Sat 14 and Sat 28 (2nd, 4th) do not.
  assert.equal(addWorkingDays('2026-11-02', 21), '2026-11-27');
  assert.equal(workingDaysLate('2026-11-27', '2026-12-09'), 9);
  assert.equal(workingDaysLate('2026-11-27', '2026-12-13'), 11);
  assert.equal(workingDaysLate('2026-12-20', '2026-12-13'), 0);
});

test('graded Sakala compensation with its caps', () => {
  assert.equal(sakalaCompensation(0, scale), 0);
  assert.equal(sakalaCompensation(3, scale), 60);
  assert.equal(sakalaCompensation(5, scale), 100);
  assert.equal(sakalaCompensation(9, scale), 260);
  assert.equal(sakalaCompensation(10, scale), 300);
  assert.equal(sakalaCompensation(15, scale), 600);
  assert.equal(sakalaCompensation(25, scale), 1500);
  assert.equal(sakalaCompensation(60, scale), 1500);
});

test('status page lines: service, status, applied date, GSC, time limit', () => {
  const s = readStatus([
    'Service: Income Certificate',
    'Application status: Pending at Revenue Inspector',
    'Date of application: 02/11/2026',
    'GSC number: 1234 5678 9012 345',
    'Sakala time limit: 21 working days',
    'Some other line',
  ]);
  assert.equal(s.status, 'pending');
  assert.equal(s.appliedOn, '2026-11-02');
  assert.equal(s.gsc, '123456789012345');
  assert.equal(s.timeLimit, 21);
  assert.equal(sakalaService(s.service), 'sakala_income_certificate_days');
  assert.equal(readStatus(['Status\tRejected', 'Reason\tDocuments not clear']).status, 'rejected');
});
