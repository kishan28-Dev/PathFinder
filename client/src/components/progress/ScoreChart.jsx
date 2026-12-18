// A small line chart of assessment scores over time (oldest -> newest), drawn with plain
// SVG so no chart library is needed. `points` = [{ date, score }].
export default function ScoreChart({ points }) {
  if (!points.length) return null;

  const width = 640;
  const height = 200;
  const pad = { top: 16, right: 16, bottom: 28, left: 36 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const x = (i) => pad.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (score) => pad.top + innerH - (score / 100) * innerH;

  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`)
    .join(' ');
  const area = `${path} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const fmt = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  // Show at most ~6 date labels so they don't overlap.
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label="Assessment score history chart"
    >
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}>
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(v)}
            y2={y(v)}
            stroke="#e2e8f0"
            strokeDasharray={v === 0 ? '' : '3 4'}
          />
          <text x={pad.left - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">
            {v}
          </text>
        </g>
      ))}

      <path d={area} fill="currentColor" className="text-brand-600" opacity="0.08" />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
        className="text-brand-600"
      />

      {points.map((p, i) => (
        <g key={i}>
          <circle
            cx={x(i)}
            cy={y(p.score)}
            r="4"
            fill="white"
            stroke="currentColor"
            strokeWidth="2"
            className="text-brand-600"
          >
            <title>{`${fmt(p.date)}: ${p.score}%`}</title>
          </circle>
          {(i % labelEvery === 0 || i === points.length - 1) && (
            <text x={x(i)} y={height - 8} textAnchor="middle" fontSize="11" fill="#94a3b8">
              {fmt(p.date)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
