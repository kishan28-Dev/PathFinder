// Updates a learner's daily activity streak. Call this any time the user does something
// that counts as "showing up" (submitting an assessment, completing a topic/resource/project).
//
// "A day" is counted in the LEARNER's timezone, not the server's. A server on Render or
// Railway runs in UTC, so without this an Indian learner's day would roll over at
// 5:30 AM instead of midnight.

const DEFAULT_TIMEZONE = 'UTC';

function isValidTimezone(timezone) {
  if (!timezone) return false;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

// Returns the calendar day ("YYYY-MM-DD") of a moment, as seen in the given timezone.
function dayKey(date, timezone = DEFAULT_TIMEZONE) {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

// Whole calendar days between two "YYYY-MM-DD" keys.
function daysBetween(fromKey, toKey) {
  const from = Date.UTC(...fromKey.split('-').map((n, i) => (i === 1 ? Number(n) - 1 : Number(n))));
  const to = Date.UTC(...toKey.split('-').map((n, i) => (i === 1 ? Number(n) - 1 : Number(n))));
  return Math.round((to - from) / 86400000);
}

function touchStreak(streak, timezone = DEFAULT_TIMEZONE, now = new Date()) {
  const todayKey = dayKey(now, timezone);
  const lastKey = streak.lastActiveDate ? dayKey(new Date(streak.lastActiveDate), timezone) : null;

  if (!lastKey) {
    streak.current = 1;
  } else {
    const diffDays = daysBetween(lastKey, todayKey);
    if (diffDays === 0) {
      // already active today, no change to the streak count
      if (!streak.current) streak.current = 1;
    } else if (diffDays === 1) {
      streak.current = (streak.current || 0) + 1;
    } else {
      streak.current = 1;
    }
  }

  streak.longest = Math.max(streak.longest || 0, streak.current);
  // Store the real moment of activity; the day is always re-derived in the learner's timezone.
  streak.lastActiveDate = now;
  return streak;
}

module.exports = { touchStreak, dayKey, daysBetween, isValidTimezone };
