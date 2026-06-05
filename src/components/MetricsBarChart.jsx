import { memo, useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { METRICS_BY_KEY } from '../constants/metrics.js';
import { formatClockTime } from '../utils/formatters.js';

/**
 * Bar chart variant for "count"-shaped metrics (errors, active users).
 *
 * Uses the same data shape as the line chart so callers can swap one for
 * the other without re-normalizing.
 */
function MetricsBarChartBase({ data, metricKeys, showLegend = true }) {
  const tickFormatter = useMemo(() => (t) => formatClockTime(t), []);

  // Down-sample to ~30 bars max so rendering stays fast at high tick rates.
  const sampled = useMemo(() => {
    if (!data?.length) return data;
    const target = 30;
    if (data.length <= target) return data;
    const stride = Math.ceil(data.length / target);
    const out = [];
    for (let i = 0; i < data.length; i += stride) out.push(data[i]);
    return out;
  }, [data]);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={sampled} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
        <XAxis
          dataKey="timestamp"
          tickFormatter={tickFormatter}
          tick={{ fontSize: 11 }}
          minTickGap={24}
          stroke="currentColor"
          className="text-slate-400 dark:text-slate-500"
        />
        <YAxis
          tick={{ fontSize: 11 }}
          stroke="currentColor"
          className="text-slate-400 dark:text-slate-500"
          width={48}
        />
        <Tooltip
          labelFormatter={tickFormatter}
          contentStyle={{
            background: 'rgba(15, 23, 42, 0.92)',
            border: 'none',
            borderRadius: 8,
            color: '#f8fafc',
            fontSize: 12,
          }}
          itemStyle={{ color: '#f8fafc' }}
        />
        {showLegend ? <Legend wrapperStyle={{ fontSize: 12 }} /> : null}
        {metricKeys.map((key) => {
          const def = METRICS_BY_KEY[key];
          if (!def) return null;
          return (
            <Bar
              key={key}
              dataKey={key}
              name={def.label}
              fill={def.color}
              isAnimationActive={false}
              radius={[3, 3, 0, 0]}
            />
          );
        })}
      </BarChart>
    </ResponsiveContainer>
  );
}

const MetricsBarChart = memo(MetricsBarChartBase, (prev, next) => {
  return (
    prev.data === next.data &&
    prev.showLegend === next.showLegend &&
    prev.metricKeys.length === next.metricKeys.length &&
    prev.metricKeys.every((k, i) => k === next.metricKeys[i])
  );
});
MetricsBarChart.displayName = 'MetricsBarChart';
export default MetricsBarChart;
