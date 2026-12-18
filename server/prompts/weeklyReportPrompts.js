// Writes a short, motivating weekly summary from numbers the server already computed.
function buildWeeklyReportPrompt({ careerName, stats, currentPhase, nextTopics, weakSkills }) {
  const system = `You are the AI Career Mentor inside CareerPath AI, writing a learner's weekly progress report.
Use ONLY the numbers given — do not invent activity. Be warm, short and specific. If the week was quiet,
be kind and suggest a small, realistic restart. Never guarantee jobs or salaries. Return ONLY valid JSON.`;

  const user = `Target career: ${careerName || 'not chosen'}
This week's numbers (last 7 days):
- Topics completed: ${stats.topicsCompleted}
- Resources completed: ${stats.resourcesCompleted}
- Projects completed: ${stats.projectsCompleted}
- Assessments taken: ${stats.assessmentsTaken}
- Active days: ${stats.activeDays} of 7
- Change in latest assessment score: ${stats.scoreChange === null ? 'no new assessment' : `${stats.scoreChange > 0 ? '+' : ''}${stats.scoreChange} points`}
Current roadmap phase: ${currentPhase || 'none'}
Next topics in the roadmap: ${nextTopics.join(', ') || 'none'}
Weakest skills: ${weakSkills.join(', ') || 'unknown'}

Return JSON matching exactly this shape:
{
  "summary": "2-3 sentences about the week",
  "wins": ["up to 3 short wins (empty if none)"],
  "focusNextWeek": ["2-3 concrete goals for next week, based on the next topics / weak skills"],
  "tip": "one practical study tip"
}`;

  return { system, user };
}

module.exports = { buildWeeklyReportPrompt };
