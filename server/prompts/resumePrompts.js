const { UNTRUSTED_RULE, wrapUntrusted } = require('./promptSafety');

// Reads the text of an uploaded resume and picks out which skills from OUR catalog the
// person has, with a level guess. It may only return names from the given list, so the
// result can be matched to real Skill records.
function buildResumeSkillsPrompt({ resumeText, catalogSkillNames }) {
  const system = `You are a careful resume reader for CareerPath AI.
Find which skills from the given skill catalog the person clearly has, based on evidence in their resume
(projects, jobs, internships, courses). Do not guess skills that have no evidence.

Level guide:
- beginner: only mentioned, e.g. in a skills list
- elementary: used in a small or course project
- intermediate: used in a real project or internship
- advanced: used for a long time or in several serious projects
- expert: clear deep expertise (rare for students)

Rules:
- "skill" MUST be copied exactly from the catalog list. Never invent a skill name.
- "evidence" is a short phrase (max 15 words) from the resume that shows the skill.
- At most 20 skills. Return ONLY valid JSON.

${UNTRUSTED_RULE}`;

  const user = `Skill catalog (use these exact names only):
${catalogSkillNames.join(', ')}

Resume text:
${wrapUntrusted('resume', resumeText, 12000)}

Return JSON matching exactly this shape:
{
  "skills": [
    { "skill": "exact catalog name", "level": "beginner | elementary | intermediate | advanced | expert", "evidence": "short phrase" }
  ]
}`;

  return { system, user };
}

module.exports = { buildResumeSkillsPrompt };
