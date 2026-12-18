import { useState } from 'react';
import { CheckCircle2, XCircle, ChevronDown, ChevronUp } from 'lucide-react';
import Card from '../common/Card';

// Shows every question after the assessment: the learner's answer, whether it was
// right, the AI feedback for written answers, the correct answer and the explanation.
export default function AnswerReview({ review = [] }) {
  const [openId, setOpenId] = useState(null);
  const [onlyMistakes, setOnlyMistakes] = useState(false);

  if (!review.length) return null;

  const items = onlyMistakes ? review.filter((r) => !r.isCorrect) : review;
  const correctCount = review.filter((r) => r.isCorrect).length;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">Question-by-Question Review</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            {correctCount} of {review.length} correct. Open a question to see the feedback and the right
            answer.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={onlyMistakes} onChange={(e) => setOnlyMistakes(e.target.checked)} />
          Show only mistakes
        </label>
      </div>

      <ul className="mt-4 space-y-2">
        {items.map((item, idx) => {
          const open = openId === item.questionId;
          return (
            <li key={item.questionId} className="rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setOpenId(open ? null : item.questionId)}
                className="flex w-full items-start gap-3 px-4 py-3 text-left"
              >
                {item.isCorrect ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                ) : (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-400">
                    Q{review.indexOf(item) + 1 || idx + 1} · {item.skill} · {item.score}%
                  </p>
                  <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-sm font-medium text-slate-800">
                    {item.question}
                  </p>
                </div>
                {open ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                )}
              </button>

              {open && (
                <div className="space-y-3 border-t border-slate-100 px-4 py-3 text-sm">
                  <p className="whitespace-pre-wrap text-slate-800">{item.question}</p>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Your answer
                    </p>
                    <p
                      className={`mt-1 whitespace-pre-wrap ${item.userAnswer ? 'text-slate-700' : 'italic text-slate-400'}`}
                    >
                      {item.userAnswer || 'No answer given'}
                    </p>
                  </div>
                  {item.feedback && (
                    <div
                      className={`rounded-lg px-3 py-2 ${item.isCorrect ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}
                    >
                      {item.feedback}
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Correct answer
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">{item.correctAnswer}</p>
                  </div>
                  {item.explanation && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Explanation
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-slate-600">{item.explanation}</p>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
