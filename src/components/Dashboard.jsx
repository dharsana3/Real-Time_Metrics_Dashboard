import { useCallback, useMemo, useRef } from 'react';
import { fetchLatestMetrics, getMockModeReason, isMockMode } from '../api/metricsApi.js';
import { METRICS } from '../constants/metrics.js';
import { useDashboard } from '../context/DashboardContext.jsx';
import useDarkMode from '../hooks/useDarkMode.js';
import useMetricsHistory from '../hooks/useMetricsHistory.js';
import usePolling from '../hooks/usePolling.js';
import {
  normalizeSnapshot,
  sliceByDateRange,
  sliceByWindow,
} from '../utils/normalizers.js';
import ChartContainer from './ChartContainer.jsx';
import ErrorBanner from './ErrorBanner.jsx';
import LastUpdated from './LastUpdated.jsx';
import MetricCard from './MetricCard.jsx';
import MetricsBarChart from './MetricsBarChart.jsx';
import MetricsLineChart from './MetricsLineChart.jsx';
import PollingController from './PollingController.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import ThresholdAlerts from './ThresholdAlerts.jsx';

/**
 * The top-level dashboard.
 *
 * Orchestration responsibilities:
 *   1. Drive a single polling loop for `/api/metrics` via usePolling.
 *   2. Push every successful tick into the rolling history buffer.
 *   3. Slice that buffer to whatever window/date-range the user picked,
 *      memoized so charts don't re-render on unrelated state changes.
 *   4. Hand each MetricCard a *narrow* slice of state (its current value
 *      + the shared history reference) so React.memo can short-circuit.
 *   5. Keep the fetcher stable across renders so usePolling never re-arms
 *      its setInterval mid-flight.
 */
export default function Dashboard() {
  const {
    intervalMs,
    paused,
    selectedMetrics,
    historyWindow,
    dateRange,
  } = useDashboard();

  const { theme, toggle: toggleTheme, isDark } = useDarkMode();

  const { history, ingest, reset, isSeeding, seedError } = useMetricsHistory({ maxPoints: 300 });

  // Stable fetcher — passes through to the API client. Defining it inline
  // would give usePolling a new function reference on every render. Even
  // though the hook reads it through a ref (so it wouldn't reset the
  // timer), keeping it stable is a clearer signal of intent and avoids
  // unnecessary effect work.
  const fetcher = useCallback(({ signal }) => fetchLatestMetrics({ signal }), []);

  // Refs to expose ingest() to the polling hook without making it part of
  // the dependency array — same stale-closure-prevention idea as in
  // useLatestRef, applied at the call site.
  const ingestRef = useRef(ingest);
  ingestRef.current = ingest;

  const handleSuccess = useCallback((payload) => {
    ingestRef.current(payload);
  }, []);

  const {
    data: latest,
    error,
    isFetching,
    lastUpdated,
    refreshNow,
  } = usePolling(fetcher, {
    intervalMs,
    enabled: !paused,
    onSuccess: handleSuccess,
  });

  // Normalize the latest snapshot once per tick; downstream cards/charts
  // consume the resulting `metrics` object by reference.
  const snapshot = useMemo(() => normalizeSnapshot(latest), [latest]);

  // Derive the visible history slice. The window and date range are
  // *display-only* concerns: we keep the full buffer in memory so toggling
  // between windows is instant.
  const visibleHistory = useMemo(() => {
    let result = history;
    if (dateRange.from || dateRange.to) {
      result = sliceByDateRange(result, dateRange);
    } else if (historyWindow) {
      result = sliceByWindow(result, historyWindow);
    }
    return result;
  }, [history, historyWindow, dateRange]);

  // Stable arrays of the metric keys that should appear in each chart.
  // Split between line-chart metrics and bar-chart metrics based on the
  // metric registry, then filter by the user's selection.
  const visibleLineKeys = useMemo(
    () =>
      METRICS.filter((m) => m.chartType === 'line' && selectedMetrics.includes(m.key)).map(
        (m) => m.key,
      ),
    [selectedMetrics],
  );

  const visibleBarKeys = useMemo(
    () =>
      METRICS.filter((m) => m.chartType === 'bar' && selectedMetrics.includes(m.key)).map(
        (m) => m.key,
      ),
    [selectedMetrics],
  );

  const visibleCards = useMemo(
    () => METRICS.filter((m) => selectedMetrics.includes(m.key)),
    [selectedMetrics],
  );

  const isStale = useMemo(() => {
    if (!lastUpdated) return false;
    return Date.now() - lastUpdated > Math.max(intervalMs * 3, 8000);
  }, [lastUpdated, intervalMs]);

  const mockBanner = isMockMode() ? (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-700 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-300">
      Backend unreachable ({getMockModeReason()}). Using in-browser mock data — start the Express
      server with <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900/50">npm run server</code> to switch to live data.
    </div>
  ) : null;

  return (
    <div className="min-h-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
        <Header
          isDark={isDark}
          onToggleTheme={toggleTheme}
          theme={theme}
          lastUpdated={lastUpdated}
          isFetching={isFetching}
          isStale={isStale}
        />

        {mockBanner}
        <ErrorBanner error={error || seedError} onRetry={refreshNow} isRetrying={isFetching} />

        <PollingController
          isFetching={isFetching}
          onRefreshNow={refreshNow}
          onResetHistory={reset}
          hasError={Boolean(error)}
        />

        <ThresholdAlerts metrics={snapshot.metrics} />

        {/* KPI cards */}
        <section
          aria-label="Live metrics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3"
        >
          {visibleCards.length === 0 ? (
            <p className="col-span-full rounded-lg border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              No metrics selected. Pick at least one in the filters above.
            </p>
          ) : (
            visibleCards.map((m) => (
              <MetricCard
                key={m.key}
                metric={m}
                value={snapshot.metrics[m.key]}
                history={visibleHistory}
              />
            ))
          )}
        </section>

        {/* Charts */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartContainer
            title="Resource utilization & latency"
            subtitle="Smoothed line trends for percentage and time-based metrics"
            height={300}
          >
            {visibleLineKeys.length ? (
              <MetricsLineChart data={visibleHistory} metricKeys={visibleLineKeys} />
            ) : (
              <EmptyChartState />
            )}
          </ChartContainer>

          <ChartContainer
            title="Traffic & errors"
            subtitle="Bar view of count-based metrics, down-sampled for clarity"
            height={300}
          >
            {visibleBarKeys.length ? (
              <MetricsBarChart data={visibleHistory} metricKeys={visibleBarKeys} />
            ) : (
              <EmptyChartState />
            )}
          </ChartContainer>
        </section>

        {/* Per-metric detail charts */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleCards.map((m) => (
            <ChartContainer
              key={m.key}
              title={m.label}
              subtitle={`Threshold-aware history · warn ≥ ${m.thresholds.warn}${m.unit} · critical ≥ ${m.thresholds.critical}${m.unit}`}
              height={180}
            >
              <MetricsLineChart
                data={visibleHistory}
                metricKeys={singletonKeyMemo(m.key)}
                showLegend={false}
              />
            </ChartContainer>
          ))}
        </section>

        <Footer isSeeding={isSeeding} />
      </div>
    </div>
  );
}

function Header({ isDark, onToggleTheme, lastUpdated, isFetching, isStale }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Real-Time Metrics Dashboard</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Live polling demo · stale-closure-safe intervals · React.memo + Recharts
        </p>
      </div>
      <div className="flex items-center gap-3">
        <LastUpdated timestamp={lastUpdated} isFetching={isFetching} isStale={isStale} />
        <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
      </div>
    </header>
  );
}

function Footer({ isSeeding }) {
  return (
    <footer className="mt-4 border-t border-slate-200 pt-4 text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500">
      {isSeeding ? 'Seeding history…' : 'Polling architecture demo · all metrics simulated'}
    </footer>
  );
}

function EmptyChartState() {
  return (
    <div className="flex h-full items-center justify-center text-xs text-slate-400 dark:text-slate-500">
      No metrics selected for this chart.
    </div>
  );
}

// Memoize singleton arrays per key so React.memo on the line chart sees a
// stable reference and skips re-renders.
const singletonKeyCache = new Map();
function singletonKeyMemo(key) {
  if (!singletonKeyCache.has(key)) singletonKeyCache.set(key, [key]);
  return singletonKeyCache.get(key);
}
