import { memo, useMemo } from 'react';
import { classifyValue, formatMetricValue, formatNumber, STATUS_STYLES } from '../utils/formatters.js';
import { aggregateSeries } from '../utils/normalizers.js';

/**
 * Single KPI card for a metric. Memoized so it only re-renders when the
 * relevant slice of state changes.
 *
 * Note we *don't* take the whole snapshot/history as props. The Dashboard
 * pre-slices state per metric so each card has narrow, stable inputs —
 * the standard "lift selection up, not data down" pattern that lets memo
 * actually do its job.
 */
function MetricCardBase({ metric, value, history, sparkline = true }) {
  const status = classifyValue(value, metric.thresholds);
  const styles = STATUS_STYLES[status];

  const stats = useMemo(() => aggregateSeries(history, metric.key), [history, metric.key]);
  const sparkPath = useMemo(() => buildSparkline(history, metric.key), [history, metric.key]);

  return (
    <article
      className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900 ring-1 ${styles.ring}`}
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {metric.label}
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{metric.description}</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${styles.bg} ${styles.text}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
          {styles.label}
        </span>
      </header>

      <div className="mt-3 flex items-baseline gap-2">
        <span
          className="text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100"
          style={{ color: status === 'ok' ? undefined : undefined }}
        >
          {formatMetricValue(value, metric)}
        </span>
      </div>

      {sparkline && sparkPath ? (
        <svg viewBox="0 0 100 28" className="mt-3 w-full h-7 overflow-visible" preserveAspectRatio="none">
          <path
            d={sparkPath.area}
            fill={metric.color}
            opacity="0.15"
          />
          <path
            d={sparkPath.line}
            fill="none"
            stroke={metric.color}
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}

      <dl className="mt-3 grid grid-cols-3 gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <Stat label="min" value={stats.min} metric={metric} />
        <Stat label="avg" value={stats.avg} metric={metric} />
        <Stat label="max" value={stats.max} metric={metric} />
      </dl>
    </article>
  );
}

function Stat({ label, value, metric }) {
  return (
    <div>
      <dt className="uppercase tracking-wider text-slate-400 dark:text-slate-500">{label}</dt>
      <dd className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
        {value == null ? '—' : formatNumber(value, metric.decimals ?? 0)}
      </dd>
    </div>
  );
}

/**
 * Tiny SVG sparkline built without a charting lib so the card stays cheap
 * to render. Returns null if there aren't enough datapoints.
 */
function buildSparkline(history, key) {
  if (!history?.length) return null;
  const points = [];
  let min = Infinity;
  let max = -Infinity;
  for (const row of history) {
    const v = row[key];
    if (v == null || Number.isNaN(v)) continue;
    points.push(v);
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (points.length < 2) return null;
  const range = max - min || 1;
  const stepX = 100 / (points.length - 1);
  let line = '';
  for (let i = 0; i < points.length; i += 1) {
    const x = i * stepX;
    const y = 28 - ((points[i] - min) / range) * 28;
    line += `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)} `;
  }
  const area = `${line}L100,28 L0,28 Z`;
  return { line: line.trim(), area };
}

const MetricCard = memo(MetricCardBase, (prev, next) => {
  return (
    prev.metric === next.metric &&
    prev.value === next.value &&
    prev.history === next.history &&
    prev.sparkline === next.sparkline
  );
});
MetricCard.displayName = 'MetricCard';
export default MetricCard;
