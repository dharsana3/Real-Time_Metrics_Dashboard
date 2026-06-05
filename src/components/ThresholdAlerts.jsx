import { memo, useMemo } from 'react';
import { METRICS } from '../constants/metrics.js';
import { classifyValue, formatMetricValue, STATUS_STYLES } from '../utils/formatters.js';

/**
 * Walks every known metric and surfaces ones that are currently in warn or
 * critical state. Memoized on `metrics` reference; the Dashboard hands us a
 * stable object until a tick produces new values.
 */
function ThresholdAlertsBase({ metrics }) {
  const alerts = useMemo(() => {
    if (!metrics) return [];
    const out = [];
    for (const def of METRICS) {
      const value = metrics[def.key];
      const status = classifyValue(value, def.thresholds);
      if (status === 'warn' || status === 'critical') {
        out.push({ def, value, status });
      }
    }
    out.sort((a, b) => (a.status === 'critical' ? -1 : 1));
    return out;
  }, [metrics]);

  if (!alerts.length) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300">
        All systems within healthy thresholds.
      </div>
    );
  }

  return (
    <ul className="flex flex-wrap gap-2">
      {alerts.map(({ def, value, status }) => {
        const styles = STATUS_STYLES[status];
        return (
          <li
            key={def.key}
            className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs ${styles.bg} ${styles.text} ring-1 ${styles.ring}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
            <span className="font-semibold">{def.label}</span>
            <span className="tabular-nums">{formatMetricValue(value, def)}</span>
            <span className="uppercase tracking-wider text-[10px] opacity-80">{styles.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

const ThresholdAlerts = memo(ThresholdAlertsBase);
ThresholdAlerts.displayName = 'ThresholdAlerts';
export default ThresholdAlerts;
