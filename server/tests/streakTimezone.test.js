const test = require('node:test');
const assert = require('node:assert/strict');
const { touchStreak, dayKey } = require('../utils/streak');

test('dayKey uses the learner timezone, not the server timezone', () => {
  // 20:00 UTC on 1 Jan is already 2 Jan (01:30) in India.
  const moment = new Date('2026-01-01T20:00:00Z');
  assert.equal(dayKey(moment, 'UTC'), '2026-01-01');
  assert.equal(dayKey(moment, 'Asia/Kolkata'), '2026-01-02');
});

test('Indian learner active at 11 PM and again at 9 AM next day gets +1, not a reset', () => {
  const lastActive = new Date('2026-03-10T17:30:00Z'); // 11:00 PM IST, 10 Mar
  const now = new Date('2026-03-11T03:30:00Z'); // 9:00 AM IST, 11 Mar
  const streak = { current: 4, longest: 4, lastActiveDate: lastActive };
  touchStreak(streak, 'Asia/Kolkata', now);
  assert.equal(streak.current, 5);
});

test('two actions on the same IST day do not double count, even across UTC midnight', () => {
  const lastActive = new Date('2026-03-10T19:00:00Z'); // 00:30 IST, 11 Mar
  const now = new Date('2026-03-11T10:00:00Z'); // 15:30 IST, 11 Mar
  const streak = { current: 2, longest: 3, lastActiveDate: lastActive };
  touchStreak(streak, 'Asia/Kolkata', now);
  assert.equal(streak.current, 2);
  assert.equal(streak.longest, 3);
});

test('an invalid timezone falls back to UTC instead of crashing', () => {
  const streak = { current: 0, longest: 0, lastActiveDate: null };
  touchStreak(streak, 'Not/AZone');
  assert.equal(streak.current, 1);
});
