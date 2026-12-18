const { v4: uuidv4 } = require('uuid');
const MentorMessage = require('../models/MentorMessage');
const Roadmap = require('../models/Roadmap');
const Progress = require('../models/Progress');
const AssessmentResult = require('../models/AssessmentResult');
const UserProfile = require('../models/UserProfile');
const AppError = require('../utils/AppError');
const groqService = require('./groqService');
const { streamGroqChat } = require('./groqClient');
const { resolveCareerContext } = require('./careerContextService');
const { listResources } = require('./resourceService');
const { setRoadmapItemCompletion } = require('./roadmapItemService');
const { buildMentorSystemPrompt, buildInterviewSystemPrompt } = require('../prompts/mentorPrompts');

const RECENT_MESSAGES = 20; // how many recent messages the AI sees word-for-word
const SUMMARIZE_AFTER = 30; // when more unsummarized messages than this exist, fold the oldest into memory
const MAX_TOOL_ROUNDS = 4;

// ---------- Context ----------

async function buildLearnerContext(profile) {
  const [careerContext, roadmap, progress, latestResult] = await Promise.all([
    resolveCareerContext(profile),
    Roadmap.findOne({ user: profile._id, isActive: true }).lean(),
    Progress.findOne({ user: profile._id }).lean(),
    AssessmentResult.findOne({ user: profile._id }).sort({ createdAt: -1 }).lean(),
  ]);

  const currentPhase = roadmap?.phases.find((p) => p.status === 'current');
  return {
    targetCareer: careerContext?.careerName,
    skillSummary: latestResult?.skillScores?.length
      ? latestResult.skillScores.map((s) => `${s.skill}: ${s.score}%`).join(', ')
      : 'not yet assessed',
    currentPhase: currentPhase ? `Phase ${currentPhase.order}: ${currentPhase.title}` : undefined,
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

// ---------- Tools the mentor can call ----------

const MENTOR_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_roadmap_overview',
      description:
        "List the phases of the learner's active roadmap with status and how many topics are done.",
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_phase_details',
      description:
        'Get the topics (with their index and done/not done), practice tasks, project brief and resources of one roadmap phase.',
      parameters: {
        type: 'object',
        properties: { phaseOrder: { type: 'integer', description: 'Phase number, starting at 1' } },
        required: ['phaseOrder'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_skill_scores',
      description: "Get the learner's latest assessment scores per skill, strengths and knowledge gaps.",
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_resources',
      description:
        'Search the verified learning-resource catalog by meaning. Use this before recommending any resource.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'What the learner wants to learn, e.g. "react hooks for beginners"',
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'mark_topic_complete',
      description:
        'Mark one roadmap topic as completed. Only use when the learner clearly says they finished that topic.',
      parameters: {
        type: 'object',
        properties: {
          phaseOrder: { type: 'integer' },
          topicIndex: {
            type: 'integer',
            description: 'Index of the topic inside the phase, from get_phase_details',
          },
        },
        required: ['phaseOrder', 'topicIndex'],
      },
    },
  },
];

const TOOL_LABELS = {
  get_roadmap_overview: 'Checking your roadmap',
  get_phase_details: 'Reading your current phase',
  get_skill_scores: 'Looking at your skill scores',
  search_resources: 'Searching verified resources',
  mark_topic_complete: 'Updating your progress',
};

async function executeTool(profile, name, args) {
  switch (name) {
    case 'get_roadmap_overview': {
      const roadmap = await Roadmap.findOne({ user: profile._id, isActive: true }).lean();
      if (!roadmap) return { error: 'The learner has no roadmap yet.' };
      return {
        careerName: roadmap.careerName,
        phases: roadmap.phases.map((p) => ({
          phaseOrder: p.order,
          title: p.title,
          status: p.status,
          topicsDone: `${p.topics.filter((t) => t.completed).length}/${p.topics.length}`,
          project: p.project?.title,
          projectDone: !!p.project?.completed,
        })),
      };
    }
    case 'get_phase_details': {
      const roadmap = await Roadmap.findOne({ user: profile._id, isActive: true })
        .populate('phases.resources.resource', 'title provider url type')
        .lean();
      const phase = roadmap?.phases.find((p) => p.order === Number(args.phaseOrder));
      if (!phase) return { error: 'No such phase.' };
      return {
        phaseOrder: phase.order,
        title: phase.title,
        description: phase.description,
        status: phase.status,
        topics: phase.topics.map((t, i) => ({ topicIndex: i, title: t.title, completed: t.completed })),
        practiceTasks: phase.practiceTasks,
        project: phase.project && {
          title: phase.project.title,
          requirements: phase.project.requirements,
          completed: phase.project.completed,
          reviewScore: phase.project.review?.score ?? null,
        },
        resources: phase.resources
          .filter((r) => r.resource)
          .map((r) => ({ title: r.resource.title, provider: r.resource.provider, url: r.resource.url })),
      };
    }
    case 'get_skill_scores': {
      const result = await AssessmentResult.findOne({ user: profile._id }).sort({ createdAt: -1 }).lean();
      if (!result) return { error: 'The learner has not taken an assessment yet.' };
      return {
        overallScore: result.overallScore,
        skillScores: result.skillScores,
        strengths: result.strengths,
        knowledgeGaps: result.knowledgeGaps,
        takenOn: result.createdAt,
      };
    }
    case 'search_resources': {
      const query = String(args.query || '').slice(0, 200);
      if (!query) return { error: 'Empty query.' };
      const found = await listResources({
        q: query,
        limit: 5,
        isFree: profile.preferences?.resourcePreference === 'only-free' ? true : undefined,
      });
      return {
        results: found.items.map((r) => ({
          title: r.title,
          provider: r.provider,
          url: r.url,
          type: r.type,
          level: r.level,
          isFree: r.isFree,
        })),
        note: found.items.length
          ? undefined
          : 'No verified resource matched. Do not invent one; suggest what to search for instead.',
      };
    }
    case 'mark_topic_complete': {
      const { roadmap } = await setRoadmapItemCompletion(profile, {
        phaseOrder: Number(args.phaseOrder),
        itemType: 'topic',
        topicIndex: Number(args.topicIndex),
        completed: true,
      });
      const phase = roadmap.phases.find((p) => p.order === Number(args.phaseOrder));
      return { ok: true, marked: phase?.topics[Number(args.topicIndex)]?.title };
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}

function parseToolArgs(raw) {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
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
 * Runs one turn of the conversation.
 *  - mode "mentor": the mentor can call tools (roadmap, scores, resource search,
 *    mark topic done) — it may take a few rounds before the final answer.
 *  - mode "interview": no tools, one question at a time.
 * Text is streamed through onToken; onToolCall(label) tells the UI what the mentor
 * is doing ("Checking your roadmap...").
 */
async function runTurn({
  profile,
  message,
  mode = 'mentor',
  sessionId = null,
  saveUserMessage = true,
  onToken = () => {},
  onToolCall = () => {},
}) {
  const context = await buildLearnerContext(profile);

  const historyFilter =
    mode === 'interview'
      ? { user: profile._id, session: sessionId }
      : { user: profile._id, mode: { $ne: 'interview' } };
  const history = await getRecentMessages(historyFilter);

  const system =
    mode === 'interview' ? buildInterviewSystemPrompt(context) : buildMentorSystemPrompt(context);
  const messages = [
    { role: 'system', content: system },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ];

  const tools = mode === 'mentor' ? MENTOR_TOOLS : undefined;
  let fullReply = '';

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const isLastRound = round === MAX_TOOL_ROUNDS - 1;
    const { content, toolCalls } = await streamGroqChat({
      feature: mode === 'interview' ? 'mock-interview' : 'mentor-chat',
      messages,
      tools: isLastRound ? undefined : tools,
      temperature: 0.6,
      onToken: (t) => {
        fullReply += t;
        onToken(t);
      },
    });

    if (!toolCalls.length) break;

    messages.push({
      role: 'assistant',
      content: content || null,
      tool_calls: toolCalls.map((tc, i) => ({
        id: tc.id || `call_${round}_${i}`,
        type: 'function',
        function: { name: tc.name, arguments: tc.arguments || '{}' },
      })),
    });

    for (let i = 0; i < toolCalls.length; i++) {
      const tc = toolCalls[i];
      onToolCall(TOOL_LABELS[tc.name] || 'Working');
      let result;
      try {
        result = await executeTool(profile, tc.name, parseToolArgs(tc.arguments));
      } catch (err) {
        result = { error: err.isOperational ? err.message : 'Tool failed' };
      }
      messages.push({
        role: 'tool',
        tool_call_id: tc.id || `call_${round}_${i}`,
        content: JSON.stringify(result).slice(0, 8000),
      });
    }
  }

  const reply =
    fullReply.trim() || "Sorry, I couldn't come up with an answer. Please try asking in a different way.";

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

async function startInterview(profile, { onToken, onToolCall } = {}) {
  const sessionId = uuidv4();
  const reply = await runTurn({
    profile,
    message: 'Please start the mock interview now with your first question.',
    mode: 'interview',
    sessionId,
    saveUserMessage: false,
    onToken,
    onToolCall,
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
  executeTool,
  MENTOR_TOOLS,
};
