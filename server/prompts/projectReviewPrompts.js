const { UNTRUSTED_RULE, wrapUntrusted } = require('./promptSafety');

// Reviews a learner's GitHub repository against the project brief of a roadmap phase.
function buildProjectReviewPrompt({ project, repo }) {
  const system = `You are a fair senior developer reviewing a learner's project for CareerPath AI.
You are given the project brief and a sample of the repository (README, file list, and some source files).
Judge how well the repository meets the brief. Be encouraging but honest.

Scoring guide: 0-39 = most requirements missing, 40-59 = partly done, 60-79 = requirements met with some gaps,
80-100 = requirements met with good quality. Only part of the repo is shown, so do not punish files you cannot see;
judge what is visible and mention if something could not be checked.

Return ONLY valid JSON. Do not guarantee any job or career outcome.

${UNTRUSTED_RULE}`;

  const files = repo.files
    .map((f) => `--- File: ${f.path} ---\n${wrapUntrusted('file', f.content, 6000)}`)
    .join('\n\n');

  const user = `PROJECT BRIEF
Title: ${project.title}
Description: ${project.description || '(none)'}
Requirements:
${(project.requirements || []).map((r, i) => `${i + 1}. ${r}`).join('\n') || '(none listed)'}
Expected outcome: ${project.expectedOutcome || '(none)'}

REPOSITORY: ${repo.fullName}
Description: ${repo.description || '(none)'}
Main language: ${repo.language || 'unknown'}

File list (may be shortened):
${repo.tree.join('\n')}

README:
${wrapUntrusted('readme', repo.readme || '(no README)', 8000)}

Some source files:
${files || '(no source files could be read)'}

Return JSON matching exactly this shape:
{
  "score": 0,
  "summary": "2-3 sentences overall verdict",
  "strengths": ["what is done well"],
  "improvements": ["specific, actionable improvements"],
  "requirementsMet": [ { "requirement": "requirement text from the brief", "met": true, "note": "short reason" } ]
}`;

  return { system, user };
}

module.exports = { buildProjectReviewPrompt };
