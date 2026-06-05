import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { METRICS, METRIC_KEYS, POLLING_INTERVALS } from '../constants/metrics.js';

/**
 * Global dashboard state.
 *
 * State managed here is what *every* part of the dashboard reads, but
 * changes are infrequent: interval, paused, selected metrics, etc. Putting
 * it in context (instead of prop-drilling) keeps the component tree clean.
 *
 * Per-tick metric values are *not* stored here — they live closer to the
 * Dashboard component so a metric update doesn't force a re-render of the
 * entire tree (which would defeat all our memoization).
 */

const DashboardContext = createContext(null);

export function DashboardProvider({ children }) {
  const [intervalMs, setIntervalMs] = useState(POLLING_INTERVALS[1].value);
  const [paused, setPaused] = useState(false);
  const [selectedMetrics, setSelectedMetrics] = useState(() =>
    METRICS.map((m) => m.key),
  );
  const [historyWindow, setHistoryWindow] = useState(60); // seconds
  const [dateRange, setDateRange] = useState({ from: null, to: null });

  const togglePaused = useCallback(() => setPaused((p) => !p), []);
  const toggleMetric = useCallback((key) => {
    setSelectedMetrics((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }, []);

  const selectAllMetrics = useCallback(() => {
    setSelectedMetrics(METRICS.map((m) => m.key));
  }, []);

  const clearDateRange = useCallback(() => {
    setDateRange({ from: null, to: null });
  }, []);

  const value = useMemo(
    () => ({
      intervalMs,
      setIntervalMs,
      paused,
      setPaused,
      togglePaused,
      selectedMetrics,
      toggleMetric,
      selectAllMetrics,
      historyWindow,
      setHistoryWindow,
      dateRange,
      setDateRange,
      clearDateRange,
    }),
    [
      intervalMs,
      paused,
      togglePaused,
      selectedMetrics,
      toggleMetric,
      selectAllMetrics,
      historyWindow,
      dateRange,
      clearDateRange,
    ],
  );

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error('useDashboard must be used inside a <DashboardProvider>');
  }
  return ctx;
}

// Re-export the metric keys so consumers can use them without a second import.
export { METRIC_KEYS };
