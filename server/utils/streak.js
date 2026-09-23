// Updates a learner's daily activity streak. Call this any time the user does something
// that counts as "showing up" (submitting an assessment, completing a topic/resource/project).
function touchStreak(streak) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const last = streak.lastActiveDate ? new Date(streak.lastActiveDate) : null;
  if (last) last.setHours(0, 0, 0, 0);

  if (!last) {
    streak.current = 1;
  } else {
    const diffDays = Math.round((today - last) / 86400000);
    if (diffDays === 0) {
      // already active today, no change to the streak count
    } else if (diffDays === 1) {
      streak.current += 1;
    } else {
      streak.current = 1;
    }
  }

  streak.longest = Math.max(streak.longest || 0, streak.current);
  streak.lastActiveDate = today;
  return streak;
}

module.exports = { touchStreak };
