const pdfParse = require('pdf-parse/lib/pdf-parse.js'); // direct path avoids pdf-parse's debug-mode file read on require
const Skill = require('../models/Skill');
const AppError = require('../utils/AppError');
const groqService = require('./groqService');
const { findMatchingSkill } = require('../utils/skillNameMatch');

const MIN_TEXT_LENGTH = 200;

/**
 * Reads a resume PDF (kept in memory only — never saved to disk or the database),
 * extracts its text, and asks the AI which skills from OUR catalog the person has.
 * Returns suggestions only; the learner confirms them in the onboarding form.
 */
async function extractSkillsFromResume(pdfBuffer) {
  if (!pdfBuffer || pdfBuffer.subarray(0, 4).toString() !== '%PDF') {
    throw new AppError('Please upload a PDF file.', 400);
  }

  let text = '';
  try {
    const parsed = await pdfParse(pdfBuffer);
    text = (parsed.text || '')
      .replace(/\s+\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .trim();
  } catch {
    throw new AppError('We could not read this PDF. Please try another file.', 400);
  }

  if (text.length < MIN_TEXT_LENGTH) {
    throw new AppError(
      'We could not find enough text in this PDF. If it is a scanned image, please upload a text-based PDF.',
      400
    );
  }

  const catalog = await Skill.find({}).select('name slug category').lean();
  if (!catalog.length)
    throw new AppError('The skill catalog is empty. Please run the seed script first.', 503);

  const ai = await groqService.extractResumeSkills({
    resumeText: text,
    catalogSkillNames: catalog.map((s) => s.name),
  });

  // Map AI names back to real Skill records; drop anything not in the catalog.
  const seen = new Set();
  const skills = [];
  for (const item of ai.skills) {
    const match = findMatchingSkill(item.skill, catalog, (s) => s.name);
    if (!match || seen.has(String(match._id))) continue;
    seen.add(String(match._id));
    skills.push({
      skill: String(match._id),
      name: match.name,
      level: item.level,
      evidence: item.evidence.slice(0, 160),
    });
  }

  return { skills };
}

module.exports = { extractSkillsFromResume };
