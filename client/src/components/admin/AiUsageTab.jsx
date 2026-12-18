import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import LoadingSpinner from '../common/LoadingSpinner';
import ErrorState from '../common/ErrorState';
import { adminGetAiUsage, adminEmbedResources } from '../../services/adminApi';
import { getErrorMessage } from '../../services/api';

const FEATURE_LABELS = {
  'assessment-generate': 'Assessment questions',
  'assessment-adaptive-question': 'Adaptive questions',
  'assessment-grade': 'Answer grading',
  'assessment-synthesis': 'Result analysis',
  'roadmap-generate': 'Roadmap',
  'resource-rank': 'Resource ranking',
  'resource-guidance': 'Resource guidance',
  'mentor-chat': 'Mentor chat',
  'mentor-memory': 'Mentor memory',
  'mock-interview': 'Mock interview',
  'interview-report': 'Interview report',
  'career-recommend': 'Career recommendation',
  'resume-skills': 'Resume reading',
  'project-review': 'Project review',
  'weekly-report': 'Weekly report',
};

// Admin view of the AI usage log: how many AI calls each feature makes, failures,
// cache hits, fallback-model use, tokens and speed.
export default function AiUsageTab() {
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [embedding, setEmbedding] = useState(false);
  const [embedMessage, setEmbedMessage] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminGetAiUsage(days)
      .then(setData)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [days]);

  useEffect(load, [load]);

  const rebuildSearch = async () => {
    setEmbedding(true);
    setEmbedMessage('');
    try {
      const r = await adminEmbedResources(true);
      setEmbedMessage(
        r.embedded === r.total
          ? `Search index rebuilt for ${r.embedded} resources.`
          : `Only ${r.embedded} of ${r.total} done — the embedding model could not be loaded on the server.`
      );
    } catch (err) {
      setEmbedMessage(getErrorMessage(err));
    } finally {
      setEmbedding(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading AI usage..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { totals, byFeature, recentErrors } = data;
  const failRate = totals.calls ? Math.round((totals.failures / totals.calls) * 100) : 0;
  const cacheRate = totals.calls ? Math.round((totals.cacheHits / totals.calls) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value={1}>Last 24 hours</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={load}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
          <Button size="sm" variant="secondary" onClick={rebuildSearch} loading={embedding}>
            <Search className="h-4 w-4" /> Rebuild smart search
          </Button>
        </div>
      </div>
      {embedMessage && <p className="text-sm text-slate-600">{embedMessage}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="AI calls" value={totals.calls} />
        <StatCard label="Failures" value={`${totals.failures} (${failRate}%)`} warn={failRate > 10} />
        <StatCard label="Served from cache" value={`${totals.cacheHits} (${cacheRate}%)`} />
        <StatCard label="Tokens used" value={totals.tokens.toLocaleString()} />
        <StatCard label="Active users" value={totals.activeUsers} />
      </div>

      <Card>
        <h3 className="font-semibold text-slate-900">By feature</h3>
        {byFeature.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">No AI calls in this period.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Feature</th>
                  <th className="py-2 pr-4 text-right">Calls</th>
                  <th className="py-2 pr-4 text-right">Failed</th>
                  <th className="py-2 pr-4 text-right">Cached</th>
                  <th className="py-2 pr-4 text-right">Fallback</th>
                  <th className="py-2 pr-4 text-right">Tokens</th>
                  <th className="py-2 text-right">Avg time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {byFeature.map((f) => (
                  <tr key={f.feature}>
                    <td className="py-2 pr-4 font-medium text-slate-700">
                      {FEATURE_LABELS[f.feature] || f.feature}
                    </td>
                    <td className="py-2 pr-4 text-right">{f.calls}</td>
                    <td className={`py-2 pr-4 text-right ${f.failures ? 'text-red-600' : ''}`}>
                      {f.failures}
                    </td>
                    <td className="py-2 pr-4 text-right">{f.cacheHits}</td>
                    <td className="py-2 pr-4 text-right">{f.fallbackCalls}</td>
                    <td className="py-2 pr-4 text-right">
                      {(f.promptTokens + f.completionTokens).toLocaleString()}
                    </td>
                    <td className="py-2 text-right">
                      {f.avgLatencyMs ? `${(f.avgLatencyMs / 1000).toFixed(1)}s` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h3 className="font-semibold text-slate-900">Recent errors</h3>
        {recentErrors.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">No errors in this period.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {recentErrors.map((e) => (
              <li key={e._id} className="py-2">
                <span className="font-medium text-slate-700">{FEATURE_LABELS[e.feature] || e.feature}</span>{' '}
                <span className="text-xs text-slate-400">
                  {e.model} · {new Date(e.createdAt).toLocaleString()}
                </span>
                <p className="mt-0.5 text-xs text-red-600">{e.error}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function StatCard({ label, value, warn }) {
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-xl font-bold ${warn ? 'text-red-600' : 'text-slate-900'}`}>{value}</p>
    </Card>
  );
}
