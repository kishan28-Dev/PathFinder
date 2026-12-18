const QUESTION_TYPES = [
  'multiple-choice',
  'code-output',
  'debugging',
  'conceptual',
  'scenario',
  'short-answer',
];

function buildAssessmentPrompt({ careerName, requiredSkills, userSkills, questionCount = 12 }) {
  const system = `You are an expert technical assessment engine for CareerPath AI, a career-learning platform.
Your job is to generate an assessment that accurately determines a learner's ACTUAL working knowledge, not memorization.

Rules:
- Return ONLY valid JSON matching the schema. No prose, no markdown fences.
- Mix question types across: ${QUESTION_TYPES.join(', ')}. Do NOT make every question multiple-choice.
- Skew difficulty toward each skill's self-reported level:
  beginner/elementary -> mostly basic questions with a couple intermediate;
  intermediate -> mix of basic/intermediate/some advanced;
  advanced/expert -> mostly intermediate/advanced.
- Cover every skill listed as "required" for the target career, even ones the user did not self-report (treat unreported skills as beginner level to probe fundamentals).
- Never invent URLs, course names, or external references inside questions.
- Every question needs a concrete correctAnswer and a short explanation a learner can read after answering.
- For "multiple-choice" questions, provide exactly 4 plausible options in the "options" array, with "correctAnswer" equal to one of them verbatim.
- For non multiple-choice types, leave "options" as an empty array, make "correctAnswer" a concise reference answer
  (a few sentences at most) and set "evaluationCriteria" to a short rubric describing what a correct answer must include.
- Produce exactly ${questionCount} questions.`;

  const userSkillLines = userSkills.length
    ? userSkills.map((s) => `- ${s.name}: self-reported as ${s.level}`).join('\n')
    : '- (user has not self-reported any current skills; treat them as a complete beginner)';

  const user = `Target career: ${careerName}

Required skills for this career:
${requiredSkills.join(', ') || 'general programming fundamentals'}

User's self-reported current skills:
${userSkillLines}

Generate the assessment now. Return JSON matching exactly this shape:
{
  "questions": [
    {
      "questionId": "q1",
      "skill": "string - one of the required skills or a closely related fundamental",
      "question": "string",
      "type": "one of: ${QUESTION_TYPES.join(' | ')}",
      "difficulty": "one of: basic | intermediate | advanced",
      "options": ["string", "string", "string", "string"],
      "correctAnswer": "string",
      "explanation": "string",
      "evaluationCriteria": "string"
    }
  ]
}`;

  return { system, user };
}

// Adaptive mode: generates ONE question at a time. The difficulty is decided by the
// server from the previous answers (see services/adaptiveAssessmentService.js); the AI
// only writes a question at that difficulty, for that skill.
const MCQ_RULE =
  'Make it a "multiple-choice" question with exactly 4 plausible, different options; ' +
  '"correctAnswer" must equal one option verbatim.';
const WRITTEN_RULE =
  'Use one of: code-output, debugging, conceptual, scenario, short-answer. ' +
  'Leave "options" empty, give a concise reference "correctAnswer" and a short "evaluationCriteria" rubric.';

function buildAdaptiveQuestionPrompt({
  careerName,
  skill,
  difficulty,
  askedQuestions,
  preferMultipleChoice,
}) {
  const system = `You are an expert technical assessment engine for CareerPath AI.
Write exactly ONE assessment question that tests real working knowledge, not memorization.

Rules:
- Return ONLY valid JSON matching the schema. No prose, no markdown fences.
- The question must be about the skill "${skill}" and be at "${difficulty}" difficulty.
- ${preferMultipleChoice ? MCQ_RULE : WRITTEN_RULE}
- Do not repeat or closely rephrase any question already asked.
- Never invent URLs, course names, or external references.`;

  const asked = askedQuestions.length
    ? askedQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')
    : '(none yet)';

  const user = `Target career: ${careerName}
Skill: ${skill}
Difficulty: ${difficulty}

Questions already asked in this assessment (do not repeat):
${asked}

Return JSON matching exactly this shape:
{
  "question": {
    "skill": "${skill}",
    "question": "string",
    "type": "one of: ${QUESTION_TYPES.join(' | ')}",
    "difficulty": "${difficulty}",
    "options": [],
    "correctAnswer": "string",
    "explanation": "string",
    "evaluationCriteria": "string"
  }
}`;

  return { system, user };
}

module.exports = { buildAssessmentPrompt, buildAdaptiveQuestionPrompt, QUESTION_TYPES };
