import { memo, useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { METRICS_BY_KEY } from '../constants/metrics.js';
import { formatClockTime } from '../utils/formatters.js';

/**
 * Live multi-series line chart.
 *
 * Wrapped in React.memo + custom equality on the `data` reference and
 * the `metricKeys` join. The polling layer hands us a new `data` array
 * each tick (via array spread in the normalizer), so reference equality
 * is exactly what we want — no deep comparison cost.
 *
 * `isAnimationActive` is intentionally false: animating every tick is
 * expensive and visually misleading for real-time data.
 */
function MetricsLineChartBase({ data, metricKeys, showLegend = true, showThresholds = true }) {
  const tickFormatter = useMemo(() => (t) => formatClockTime(t), []);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-700" />
        <XAxis
          dataKey="timestamp"
          tickFormatter={tickFormatter}
          tick={{ fontSize: 11 }}
          minTickGap={32}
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
            <Line
              key={key}
              type="monotone"
              dataKey={key}
              name={def.label}
              stroke={def.color}
              dot={false}
              strokeWidth={2}
              isAnimationActive={false}
              connectNulls
            />
          );
        })}
        {showThresholds && metricKeys.length === 1
          ? (() => {
              const def = METRICS_BY_KEY[metricKeys[0]];
              if (!def?.thresholds) return null;
              return (
                <>
                  <ReferenceLine
                    y={def.thresholds.warn}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    label={{ value: 'warn', position: 'right', fill: '#f59e0b', fontSize: 10 }}
                  />
                  <ReferenceLine
                    y={def.thresholds.critical}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    label={{ value: 'critical', position: 'right', fill: '#ef4444', fontSize: 10 }}
                  />
                </>
              );
            })()
          : null}
      </LineChart>
    </ResponsiveContainer>
  );
}

const MetricsLineChart = memo(MetricsLineChartBase, (prev, next) => {
  // Cheap reference equality: useMemo upstream guarantees stable refs.
  return (
    prev.data === next.data &&
    prev.showLegend === next.showLegend &&
    prev.showThresholds === next.showThresholds &&
    prev.metricKeys.length === next.metricKeys.length &&
    prev.metricKeys.every((k, i) => k === next.metricKeys[i])
  );
});
MetricsLineChart.displayName = 'MetricsLineChart';
export default MetricsLineChart;
