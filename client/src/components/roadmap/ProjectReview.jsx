import { useState } from 'react';
import { Github, CheckCircle2, XCircle, Sparkles } from 'lucide-react';
import Button from '../common/Button';
import ProgressBar from '../common/ProgressBar';

// Lets the learner submit their GitHub repo for a phase project. The AI reads the repo,
// checks it against the project requirements, and (if it passes) marks the project done.
export default function ProjectReview({ review, onSubmit }) {
  const [repoUrl, setRepoUrl] = useState(review?.repoUrl || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await onSubmit(repoUrl.trim());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 border-t border-slate-200 pt-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
        <Sparkles className="h-3.5 w-3.5 text-brand-600" /> AI Project Review
      </p>
      <form onSubmit={submit} className="mt-2 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Github className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="url"
            required
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/you/your-project"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>
        <Button type="submit" size="sm" loading={loading}>
          {review ? 'Review Again' : 'Get AI Review'}
        </Button>
      </form>
      <p className="mt-1 text-xs text-slate-400">
        The repository must be public. If the review score is 60% or more, the project is marked complete.
      </p>
      {loading && (
        <p className="mt-2 text-xs text-slate-500">
          Reading your repository and checking the requirements... this can take up to a minute.
        </p>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

      {review && !loading && (
        <div className="mt-4 space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-slate-200">
          <div className="flex items-center gap-3">
            <span className={`text-2xl font-bold ${review.passed ? 'text-emerald-600' : 'text-amber-600'}`}>
              {review.score}%
            </span>
            <div className="flex-1">
              <ProgressBar
                value={review.score}
                barClassName={review.passed ? '!bg-emerald-500' : '!bg-amber-500'}
              />
              <p className="mt-1 text-xs text-slate-500">
                {review.passed
                  ? 'Passed — project marked complete'
                  : 'Not passed yet — see the improvements below'}{' '}
                · {new Date(review.reviewedAt).toLocaleDateString()}
              </p>
            </div>
          </div>
          <p className="text-slate-700">{review.summary}</p>

          {review.requirementsMet?.length > 0 && (
            <ul className="space-y-1.5">
              {review.requirementsMet.map((r) => (
                <li key={r.requirement} className="flex gap-2">
                  {r.met ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  )}
                  <span className="text-slate-600">
                    <span className="font-medium text-slate-800">{r.requirement}</span>
                    {r.note && <span className="text-slate-500"> — {r.note}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {review.strengths?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Done well</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-600">
                {review.strengths.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}
          {review.improvements?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">Improve</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-600">
                {review.improvements.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
