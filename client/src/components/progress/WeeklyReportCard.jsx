import { useEffect, useState } from 'react';
import { Sparkles, Trophy, Target, Lightbulb } from 'lucide-react';
import Card from '../common/Card';
import LoadingSpinner from '../common/LoadingSpinner';
import { getWeeklyReport } from '../../services/progressApi';
import { getErrorMessage } from '../../services/api';

// AI-written summary of the learner's last 7 days. Generated once per week on the
// server and cached, so opening this page again does not cost another AI call.
export default function WeeklyReportCard() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getWeeklyReport()
      .then(setReport)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Card>
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-brand-600" />
        <h3 className="font-semibold text-slate-900">Your Weekly AI Report</h3>
        {report?.weekStart && <span className="text-xs text-slate-400">week of {report.weekStart}</span>}
      </div>

      {loading && <LoadingSpinner className="mt-4" label="Writing your weekly report..." />}
      {!loading && error && <p className="mt-3 text-sm text-slate-400">{error}</p>}

      {!loading && report && (
        <div className="mt-4 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Active days" value={`${report.stats.activeDays}/7`} />
            <Stat label="Topics done" value={report.stats.topicsCompleted} />
            <Stat label="Resources done" value={report.stats.resourcesCompleted} />
            <Stat
              label="Score change"
              value={
                report.stats.scoreChange === null
                  ? '—'
                  : `${report.stats.scoreChange > 0 ? '+' : ''}${report.stats.scoreChange}`
              }
            />
          </div>

          <p className="text-slate-700">{report.summary}</p>

          {report.wins?.length > 0 && (
            <Section icon={Trophy} color="text-emerald-600" title="Wins" items={report.wins} />
          )}
          {report.focusNextWeek?.length > 0 && (
            <Section
              icon={Target}
              color="text-brand-600"
              title="Focus next week"
              items={report.focusNextWeek}
            />
          )}
          {report.tip && (
            <div className="flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-amber-800">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" /> <span>{report.tip}</span>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}

function Section({ icon: Icon, color, title, items }) {
  return (
    <div>
      <p className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${color}`}>
        <Icon className="h-3.5 w-3.5" /> {title}
      </p>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-slate-600">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
