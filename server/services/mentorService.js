const { v4: uuidv4 } = require('uuid');
const MentorMessage = require('../models/MentorMessage');
const Roadmap = require('../models/Roadmap');
const Progress = require('../models/Progress');
const AssessmentResult = require('../models/AssessmentResult');
const UserProfile = require('../models/UserProfile');
const AppError = require('../utils/AppError');
const groqService = require('./groqService');
const { resolveCareerContext } = require('./careerContextService');

const RECENT_MESSAGES = 20; // how many recent messages the AI sees word-for-word
const SUMMARIZE_AFTER = 30; // when more unsummarized messages than this exist, fold the oldest into memory

// ---------- Context ----------

async function buildLearnerContext(profile) {
  const [careerContext, roadmap, progress, latestResult] = await Promise.all([
    resolveCareerContext(profile),
    Roadmap.findOne({ user: profile._id, isActive: true }).lean(),
    Progress.findOne({ user: profile._id }).lean(),
    AssessmentResult.findOne({ user: profile._id }).sort({ createdAt: -1 }).lean(),
  ]);

  const currentPhase = roadmap?.phases.find((p) => p.status === 'current');
  const roadmapSummary = roadmap?.phases
    .map(
      (phase) =>
        `Phase ${phase.order}: ${phase.title} (${phase.status}; ${phase.topics.filter((topic) => topic.completed).length}/${phase.topics.length} topics complete)`
    )
    .join('; ');
  const profileDetails = [
    profile.aboutYou?.currentRole && `current role: ${profile.aboutYou.currentRole}`,
    profile.aboutYou?.experienceLevel && `experience: ${profile.aboutYou.experienceLevel}`,
    profile.aboutYou?.learningGoal && `goal: ${profile.aboutYou.learningGoal}`,
    profile.preferences?.hoursPerWeek && `${profile.preferences.hoursPerWeek} learning hours per week`,
    profile.preferences?.learningFormat?.length &&
      `preferred formats: ${profile.preferences.learningFormat.join(', ')}`,
    profile.preferences?.resourcePreference &&
      `resource preference: ${profile.preferences.resourcePreference}`,
  ].filter(Boolean);
  return {
    targetCareer: careerContext?.careerName,
    profileSummary: profileDetails.join('; '),
    skillSummary: latestResult?.skillScores?.length
      ? latestResult.skillScores.map((s) => `${s.skill}: ${s.score}%`).join(', ')
      : 'not yet assessed',
    currentPhase: currentPhase ? `Phase ${currentPhase.order}: ${currentPhase.title}` : undefined,
    roadmapSummary,
    progressSummary: progress
      ? `${progress.overallProgress}% through the roadmap, ${profile.streak?.current || 0}-day learning streak`
      : 'no roadmap progress yet',
    memory: profile.mentorMemory?.summary || '',
  };
}

// The LATEST N messages, returned oldest-first. (The old code sorted oldest-first and
// then took the first 20, so the AI only ever saw the very first 20 messages.)
async function getRecentMessages(filter, limit = RECENT_MESSAGES) {
  const latest = await MentorMessage.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit).lean();
  return latest.reverse();
}

// ---------- Long-term memory ----------

// When the conversation grows, the oldest messages (outside the recent window) are
// summarized by the AI into profile.mentorMemory.summary. Runs after the reply is
// sent, so the learner never waits for it.
async function updateMentorMemory(profileId) {
  const profile = await UserProfile.findById(profileId);
  if (!profile) return;

  const since = profile.mentorMemory?.summarizedUntil;
  const filter = {
    user: profile._id,
    mode: { $ne: 'interview' },
    ...(since ? { createdAt: { $gt: since } } : {}),
  };
  const unsummarized = await MentorMessage.find(filter).sort({ createdAt: 1, _id: 1 }).lean();
  if (unsummarized.length <= SUMMARIZE_AFTER) return;

  const toSummarize = unsummarized.slice(0, unsummarized.length - RECENT_MESSAGES);
  const summary = await groqService.summarizeMentorMemory({
    previousSummary: profile.mentorMemory?.summary || '',
    messages: toSummarize.map((m) => ({ role: m.role, content: m.content.slice(0, 1500) })),
  });

  await UserProfile.updateOne(
    { _id: profile._id },
    {
      'mentorMemory.summary': summary,
      'mentorMemory.summarizedUntil': toSummarize[toSummarize.length - 1].createdAt,
    }
  );
}

// ---------- One mentor / interview turn ----------

/**
 * Runs one complete, non-streaming mentor or interview turn.
 */
async function runTurn({
  profile,
  message,
  mode = 'mentor',
  sessionId = null,
  saveUserMessage = true,
}) {
  const context = await buildLearnerContext(profile);

  const historyFilter =
    mode === 'interview'
      ? { user: profile._id, session: sessionId }
      : { user: profile._id, mode: { $ne: 'interview' } };
  const history = await getRecentMessages(historyFilter);

  const reply = await groqService.generateMentorResponse({ context, history, message, mode });

  const toSave = [];
  if (saveUserMessage)
    toSave.push({ user: profile._id, role: 'user', content: message, mode, session: sessionId });
  toSave.push({ user: profile._id, role: 'assistant', content: reply, mode, session: sessionId });
  // Saved one by one so the user message is always stored before the reply.
  for (const doc of toSave) await MentorMessage.create(doc);

  if (mode === 'mentor') {
    updateMentorMemory(profile._id).catch((err) =>
      console.warn('[mentor] memory update failed:', err.message)
    );
  }

  return reply;
}

// ---------- Mock interview ----------

async function startInterview(profile) {
  const sessionId = uuidv4();
  const reply = await runTurn({
    profile,
    message: 'Please start the mock interview now with your first question.',
    mode: 'interview',
    sessionId,
    saveUserMessage: false,
  });
  return { sessionId, reply };
}

async function finishInterview(profile, sessionId) {
  const messages = await MentorMessage.find({ user: profile._id, session: sessionId })
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  if (!messages.length) throw new AppError('Interview session not found.', 404);
  if (!messages.some((m) => m.role === 'user'))
    throw new AppError('Answer at least one question before finishing.', 400);

  const careerContext = await resolveCareerContext(profile);
  const transcript = messages
    .map((m) => `${m.role === 'user' ? 'CANDIDATE' : 'INTERVIEWER'}: ${m.content.slice(0, 2000)}`)
    .join('\n\n');

  return groqService.generateInterviewReport({ targetCareer: careerContext?.careerName, transcript });
}

async function getInterviewMessages(profile, sessionId) {
  return MentorMessage.find({ user: profile._id, session: sessionId }).sort({ createdAt: 1, _id: 1 }).lean();
}

module.exports = {
  runTurn,
  startInterview,
  finishInterview,
  getInterviewMessages,
  getRecentMessages,
  updateMentorMemory,
};
