import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardCheck,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Zap,
  ListChecks,
  RotateCcw,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import Modal from '../components/common/Modal';
import ProgressBar from '../components/common/ProgressBar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import CyclingLoadingMessage from '../components/common/CyclingLoadingMessage';
import QuizQuestion from '../components/assessment/QuizQuestion';
import AnswerReview from '../components/assessment/AnswerReview';
import SkillGapCard from '../components/common/SkillGapCard';
import { useProfile } from '../context/ProfileContext';
import {
  generateAssessment,
  submitAssessment,
  getAssessmentHistory,
  getInProgressAssessment,
  startAdaptiveAssessment,
  answerAdaptiveQuestion,
  continueAdaptiveAssessment,
} from '../services/assessmentApi';
import { generateRoadmap } from '../services/roadmapApi';
import { getErrorMessage } from '../services/api';

const GENERATING_MESSAGES = [
  'Analyzing your target career...',
  'Calibrating questions to your current skills...',
  'Preparing your personalized assessment...',
];

const EVALUATING_MESSAGES = [
  'Grading your answers...',
  'Analyzing your current skills...',
  'Identifying skill gaps...',
];

// Answers are saved in the browser while the learner works, so a refresh or a closed
// tab does not lose them.
const storageKey = (assessmentId) => `assessment-draft-${assessmentId}`;

function loadDraft(assessmentId) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(assessmentId))) || null;
  } catch {
    return null;
  }
}

function saveDraft(assessmentId, draft) {
  try {
    localStorage.setItem(storageKey(assessmentId), JSON.stringify(draft));
  } catch {
    // storage full or blocked — not critical
  }
}

function clearDraft(assessmentId) {
  try {
    localStorage.removeItem(storageKey(assessmentId));
  } catch {
    // ignore
  }
}

export default function AssessmentPage() {
  const { profile, refresh: refreshProfile } = useProfile();
  const navigate = useNavigate();

  // intro | generating | in-progress | confirm | evaluating | adaptive | results | error
  const [phase, setPhase] = useState('intro');
  const [error, setError] = useState('');
  const [mode, setMode] = useState('standard');
  const [unfinished, setUnfinished] = useState(null);
  const [checkingUnfinished, setCheckingUnfinished] = useState(true);

  // standard mode
  const [assessment, setAssessment] = useState(null); // { assessmentId, questions }
  const [answers, setAnswers] = useState({});
  const [index, setIndex] = useState(0);

  // adaptive mode
  const [adaptive, setAdaptive] = useState(null); // { assessmentId, currentQuestion, progress, feedback, nextQuestion, needsRetry }
  const [adaptiveAnswer, setAdaptiveAnswer] = useState('');
  const [adaptiveBusy, setAdaptiveBusy] = useState(false);

  const [result, setResult] = useState(null);
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [isReassessmentFlow, setIsReassessmentFlow] = useState(false);
  const [previousScores, setPreviousScores] = useState(null);

  const hasCareerGoal = !!(profile?.targetCareer || profile?.customCareerName);
  const isReassessment = !!profile?.currentRoadmap;

  useEffect(() => {
    getInProgressAssessment()
      .then(setUnfinished)
      .catch(() => setUnfinished(null))
      .finally(() => setCheckingUnfinished(false));
  }, []);

  // Save standard-mode answers as the learner types.
  useEffect(() => {
    if (assessment?.assessmentId && phase === 'in-progress')
      saveDraft(assessment.assessmentId, { answers, index });
  }, [assessment, answers, index, phase]);

  const loadPreviousScores = async (newResultId) => {
    try {
      const history = await getAssessmentHistory();
      // history is newest first; the first entry that is not the one we just created
      // is the prior attempt to compare against.
      const previous = history.find((h) => h._id !== newResultId);
      if (previous) setPreviousScores(new Map(previous.skillScores.map((s) => [s.skill, s.score])));
    } catch {
      // Comparison is a nice-to-have; missing history shouldn't block showing results.
    }
  };

  const showResults = async (data, assessmentId, compareWithPrevious = isReassessmentFlow) => {
    if (assessmentId) clearDraft(assessmentId);
    setResult(data);
    if (compareWithPrevious) await loadPreviousScores(data.resultId);
    setPhase('results');
    refreshProfile?.({ silent: true }); // streak + skill levels changed
  };

  // ---------- Start / resume ----------

  const startAssessment = async () => {
    const type = isReassessment ? 'reassessment' : 'initial';
    setPhase('generating');
    setError('');
    setIsReassessmentFlow(type === 'reassessment');
    try {
      if (mode === 'adaptive') {
        const data = await startAdaptiveAssessment({ type });
        setAdaptive({ ...data, feedback: null });
        setAdaptiveAnswer('');
        setPhase('adaptive');
      } else {
        const data = await generateAssessment({ type });
        setAssessment(data);
        setAnswers({});
        setIndex(0);
        setPhase('in-progress');
      }
      setUnfinished(null);
    } catch (err) {
      setError(getErrorMessage(err));
      setPhase('error');
    }
  };

  const resumeAssessment = async () => {
    if (!unfinished) return;
    setIsReassessmentFlow(unfinished.type === 'reassessment');
    setError('');

    if (unfinished.mode === 'adaptive') {
      setPhase('generating');
      try {
        const data = await continueAdaptiveAssessment(unfinished.assessmentId);
        if (data.done)
          return showResults(data.result, unfinished.assessmentId, unfinished.type === 'reassessment');
        setAdaptive({ ...data, feedback: null });
        setAdaptiveAnswer(loadDraft(unfinished.assessmentId)?.answer || '');
        setPhase('adaptive');
      } catch (err) {
        setError(getErrorMessage(err));
        setPhase('error');
      }
      return;
    }

    const draft = loadDraft(unfinished.assessmentId);
    setAssessment(unfinished);
    setAnswers(draft?.answers || {});
    setIndex(Math.min(draft?.index || 0, unfinished.questions.length - 1));
    setPhase('in-progress');
  };

  // ---------- Standard mode ----------

  const currentQuestion = assessment?.questions?.[index];
  const answeredCount = Object.values(answers).filter((a) => a && a.trim().length > 0).length;

  const handleSubmit = async () => {
    setPhase('evaluating');
    try {
      const payload = {
        assessmentId: assessment.assessmentId,
        answers: assessment.questions.map((q) => ({
          questionId: q.questionId,
          answer: answers[q.questionId] || '',
        })),
      };
      const data = await submitAssessment(payload);
      await showResults(data, assessment.assessmentId);
    } catch (err) {
      setError(getErrorMessage(err));
      setPhase('error');
    }
  };

  // ---------- Adaptive mode ----------

  const submitAdaptiveAnswer = async () => {
    const q = adaptive.currentQuestion;
    setAdaptiveBusy(true);
    setError('');
    try {
      const data = await answerAdaptiveQuestion({
        assessmentId: adaptive.assessmentId,
        questionId: q.questionId,
        answer: adaptiveAnswer,
      });
      clearDraft(adaptive.assessmentId);
      if (data.done) {
        setAdaptive((a) => ({
          ...a,
          feedback: data.feedback,
          progress: data.progress,
          finalResult: data.result,
        }));
      } else {
        setAdaptive((a) => ({
          ...a,
          feedback: data.feedback,
          nextQuestion: data.nextQuestion,
          needsRetry: !!data.needsRetry,
          progress: data.progress,
        }));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setAdaptiveBusy(false);
    }
  };

  const goToNextAdaptiveQuestion = async () => {
    if (adaptive.finalResult) return showResults(adaptive.finalResult, adaptive.assessmentId);

    if (adaptive.needsRetry || !adaptive.nextQuestion) {
      setAdaptiveBusy(true);
      try {
        const data = await continueAdaptiveAssessment(adaptive.assessmentId);
        if (data.done) return showResults(data.result, adaptive.assessmentId);
        setAdaptive({ ...data, feedback: null });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setAdaptiveBusy(false);
      }
    } else {
      setAdaptive((a) => ({ ...a, currentQuestion: a.nextQuestion, nextQuestion: null, feedback: null }));
    }
    setAdaptiveAnswer('');
  };

  const handleGenerateRoadmap = async () => {
    setRoadmapLoading(true);
    try {
      await generateRoadmap();
      await refreshProfile?.({ silent: true });
      navigate('/roadmap');
    } catch (err) {
      setError(getErrorMessage(err));
      setRoadmapLoading(false);
    }
  };

  // ---------- Render ----------

  if (!hasCareerGoal) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="Choose a career goal first"
        description="We need to know what you're working toward before we can generate a meaningful assessment."
        action={<Button onClick={() => navigate('/onboarding')}>Complete Onboarding</Button>}
      />
    );
  }

  if (phase === 'generating') return <CyclingLoadingMessage messages={GENERATING_MESSAGES} />;
  if (phase === 'evaluating') return <CyclingLoadingMessage messages={EVALUATING_MESSAGES} />;

  if (phase === 'error') {
    return <ErrorState message={error} onRetry={() => setPhase(assessment ? 'in-progress' : 'intro')} />;
  }

  if (phase === 'intro') {
    if (checkingUnfinished) return <LoadingSpinner fullScreen label="Loading..." />;

    return (
      <div className="mx-auto max-w-2xl space-y-6">
        {unfinished && (
          <Card className="border-amber-200 bg-amber-50/60">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900">You have an unfinished assessment</p>
                <p className="mt-1 text-sm text-slate-600">
                  {unfinished.mode === 'adaptive'
                    ? `Adaptive mode — ${unfinished.progress.answered} of ${unfinished.progress.total} questions answered.`
                    : `${unfinished.questions.length} questions — your saved answers will come back.`}
                </p>
              </div>
              <Button onClick={resumeAssessment}>
                <RotateCcw className="h-4 w-4" /> Continue
              </Button>
            </div>
          </Card>
        )}

        <Card>
          <div className="text-center">
            <ClipboardCheck className="mx-auto h-10 w-10 text-brand-600" />
            <h2 className="mt-3 text-xl font-bold text-slate-900">
              {isReassessment ? 'Reassess your skills' : 'Take your skill assessment'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {isReassessment
                ? "See how much you've grown. We'll compare your new scores to your previous ones."
                : 'Questions are calibrated to your target career and the skills you told us about.'}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ModeOption
              selected={mode === 'standard'}
              onClick={() => setMode('standard')}
              icon={ListChecks}
              title="Standard"
              text="12 questions at once. Review and change answers before you submit. About 10-15 minutes."
            />
            <ModeOption
              selected={mode === 'adaptive'}
              onClick={() => setMode('adaptive')}
              icon={Zap}
              title="Adaptive (AI)"
              text="10 questions, one at a time. Answer right and the next gets harder; answer wrong and it gets easier. Instant feedback."
            />
          </div>

          <div className="mt-6 flex justify-center">
            <Button onClick={startAssessment}>
              {unfinished ? 'Start a New Assessment' : 'Start Assessment'}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (phase === 'results' && result) {
    return (
      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500">Overall Score</p>
              <p className="text-4xl font-bold text-slate-900">{result.overallScore}%</p>
            </div>
            <div className="max-w-sm text-sm text-slate-600">
              <p className="font-medium text-slate-800">Recommended starting point</p>
              <p className="mt-1">{result.recommendedStartingPoint}</p>
            </div>
          </div>
        </Card>

        <Card>
          <h3 className="font-semibold text-slate-900">Skill-by-Skill Breakdown</h3>
          <div className="mt-4 space-y-3">
            {result.skillScores.map((s) => {
              const prev = previousScores?.get(s.skill);
              const delta = typeof prev === 'number' ? s.score - prev : null;
              return (
                <div key={s.skill}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{s.skill}</span>
                    <span className="text-slate-500">
                      {typeof prev === 'number' && (
                        <span className="mr-1.5 text-xs text-slate-400">{prev}% →</span>
                      )}
                      {s.score}%
                      {delta !== null && delta !== 0 && (
                        <span
                          className={`ml-1.5 text-xs font-semibold ${delta > 0 ? 'text-emerald-600' : 'text-red-500'}`}
                        >
                          {delta > 0 ? '+' : ''}
                          {delta}
                        </span>
                      )}
                    </span>
                  </div>
                  <ProgressBar value={s.score} className="mt-1.5" />
                </div>
              );
            })}
          </div>
        </Card>

        <SkillGapCard skillGap={result.skillGap} />

        <AnswerReview review={result.review} />

        <Card className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-slate-900">Ready for your personalized roadmap?</p>
            <p className="mt-1 text-sm text-slate-500">
              We'll build a phased learning path around exactly what you need next.
            </p>
          </div>
          <Button onClick={handleGenerateRoadmap} loading={roadmapLoading}>
            <Sparkles className="h-4 w-4" /> Generate My Roadmap
          </Button>
        </Card>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    );
  }

  if (phase === 'adaptive' && adaptive) {
    const { progress, feedback } = adaptive;
    const shownNumber = feedback ? progress.answered : progress.answered + 1;

    return (
      <div className="mx-auto max-w-2xl">
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-500">
          <span className="flex items-center gap-1">
            <Zap className="h-3.5 w-3.5 text-brand-600" /> Adaptive assessment
          </span>
          <span>
            {progress.answered} / {progress.total} answered
          </span>
        </div>
        <ProgressBar value={(progress.answered / progress.total) * 100} className="mb-6" />

        <Card>
          {adaptive.currentQuestion && (
            <QuizQuestion
              question={adaptive.currentQuestion}
              index={shownNumber - 1}
              total={progress.total}
              answer={adaptiveAnswer}
              disabled={!!feedback}
              onAnswerChange={(val) => {
                setAdaptiveAnswer(val);
                saveDraft(adaptive.assessmentId, { answer: val });
              }}
            />
          )}

          {feedback && <AdaptiveFeedback feedback={feedback} />}

          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

          <div className="mt-8 flex justify-end border-t border-slate-100 pt-6">
            {!feedback ? (
              <Button onClick={submitAdaptiveAnswer} loading={adaptiveBusy} disabled={!adaptiveAnswer.trim()}>
                Check Answer
              </Button>
            ) : (
              <Button onClick={goToNextAdaptiveQuestion} loading={adaptiveBusy}>
                {adaptive.finalResult ? 'See My Results' : 'Next Question'} <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  if ((phase === 'in-progress' || phase === 'confirm') && currentQuestion) {
    const total = assessment.questions.length;
    const isLast = index === total - 1;

    return (
      <div className="mx-auto max-w-2xl">
        <ProgressBar value={((index + 1) / total) * 100} className="mb-6" />
        <Card>
          <QuizQuestion
            question={currentQuestion}
            index={index}
            total={total}
            answer={answers[currentQuestion.questionId]}
            onAnswerChange={(val) => setAnswers((a) => ({ ...a, [currentQuestion.questionId]: val }))}
          />

          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-6">
            <Button
              variant="ghost"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
            >
              <ArrowLeft className="h-4 w-4" /> Previous
            </Button>
            {isLast ? (
              <Button onClick={() => setPhase('confirm')}>Submit Assessment</Button>
            ) : (
              <Button onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}>
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
          <p className="mt-3 text-center text-xs text-slate-400">
            Your answers are saved on this device as you go.
          </p>
        </Card>

        <Modal
          open={phase === 'confirm'}
          onClose={() => setPhase('in-progress')}
          title="Submit assessment?"
          footer={
            <>
              <Button variant="secondary" onClick={() => setPhase('in-progress')}>
                Keep Reviewing
              </Button>
              <Button onClick={handleSubmit}>Submit</Button>
            </>
          }
        >
          <p>
            You've answered {answeredCount} of {total} questions. Once submitted, you won't be able to change
            your answers.
          </p>
        </Modal>
      </div>
    );
  }

  return null;
}

function ModeOption({ selected, onClick, icon: Icon, title, text }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border p-4 text-left transition-colors ${
        selected
          ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-200'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${selected ? 'text-brand-600' : 'text-slate-400'}`} />
        <span className="font-semibold text-slate-900">{title}</span>
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{text}</p>
    </button>
  );
}

function AdaptiveFeedback({ feedback }) {
  return (
    <div
      className={`mt-6 rounded-xl border p-4 text-sm ${feedback.isCorrect ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}
    >
      <div className="flex items-center gap-2 font-semibold">
        {feedback.isCorrect ? (
          <>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />{' '}
            <span className="text-emerald-800">Correct! ({feedback.score}%)</span>
          </>
        ) : (
          <>
            <XCircle className="h-5 w-5 text-amber-600" />{' '}
            <span className="text-amber-800">Not quite ({feedback.score}%).</span>
          </>
        )}
      </div>
      {feedback.feedback && <p className="mt-2 text-slate-700">{feedback.feedback}</p>}
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Correct answer</p>
      <p className="mt-1 whitespace-pre-wrap text-slate-700">{feedback.correctAnswer}</p>
      {feedback.explanation && (
        <p className="mt-2 whitespace-pre-wrap text-slate-600">{feedback.explanation}</p>
      )}
    </div>
  );
}
