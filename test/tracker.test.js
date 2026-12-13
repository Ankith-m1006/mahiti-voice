import test from 'node:test';
import assert from 'node:assert/strict';
import { workingDaysAfter, parseFiledOn, wantsAppeal, paperOrOnline, track, icsFor } from '../public/shared/tracker.js';

const today = '2026-12-13'; // a Sunday

test('working days skip Saturday and Sunday', () => {
  assert.equal(workingDaysAfter('2026-12-11', 2), '2026-12-15'); // Fri -> Tue
  assert.equal(workingDaysAfter('2026-12-14', 2), '2026-12-16'); // Mon -> Wed
});

test('filed-on dates by voice, never in the future', () => {
  assert.equal(parseFiledOn('ಇವತ್ತು', today), today);
  assert.equal(parseFiledOn('ನಿನ್ನೆ ಸಲ್ಲಿಸಿದೆ', today), '2026-12-12');
  assert.equal(parseFiledOn('3 ದಿನದ ಹಿಂದೆ', today), '2026-12-10');
  assert.equal(parseFiledOn('2 ಡಿಸೆಂಬರ್', today), '2026-12-02');
  assert.equal(parseFiledOn('20 ಡಿಸೆಂಬರ್', today), '2025-12-20');
  assert.equal(parseFiledOn('೨/೧೨/೨೦೨೬', today), '2026-12-02');
  assert.equal(parseFiledOn('banana', today), null);
  assert.equal(parseFiledOn('1/1/2027', today), null);
});

test('one word opens the appeal; online or paper is understood', () => {
  assert.ok(wantsAppeal('ಮೇಲ್ಮನವಿ'));
  assert.ok(wantsAppeal('first appeal please'));
  assert.ok(!wantsAppeal('ಸರಿ'));
  assert.equal(paperOrOnline('ಕಚೇರಿಗೆ ಕೈಯಲ್ಲಿ ಕೊಟ್ಟೆ'), 'paper');
  assert.equal(paperOrOnline('ಆನ್‌ಲೈನ್'), 'online');
});

test('a widow pension filed 40 days ago is late with the appeal open; paper starts the registration clock', () => {
  const t1 = track({ id: '1', savedOn: '2026-11-03', filedOn: '2026-11-03', draft: { replyDays: 30, appealDays: 30 } }, today);
  assert.equal(t1.due, '2026-12-03');
  assert.equal(t1.left, -10);
  assert.ok(t1.late && t1.appealOpen);
  const t2 = track({ id: '2', savedOn: '2026-12-10', filedOn: '2026-12-10', mode: 'paper', draft: {} }, today);
  assert.equal(t2.registrationDue, '2026-12-14');
  assert.equal(t2.registrationLate, false);
  const t3 = track({ id: '3', savedOn: '2026-12-01', filedOn: '2026-12-01', mode: 'paper', draft: {} }, today);
  assert.ok(t3.registrationLate);
  assert.equal(track({ ...t3, id: '3', savedOn: '2026-12-01', filedOn: '2026-12-01', mode: 'paper', regNo: 'KA123', draft: {} }, today).registrationLate, false);
});

test('reminders: a valid calendar with day 25 and day 31', () => {
  const ics = icsFor({ id: '9', savedOn: '2026-12-13', draft: { replyDays: 30 } }, 'RTI, Ward 14 road', { soon: 'reply due in 5 days', soonBody: 'x', late: 'no reply? file the First Appeal', lateBody: 'y' });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270107/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270113/);
  assert.match(ics, /SUMMARY:RTI\\, Ward 14 road: no reply\? file the First Appeal/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
});
