import { memo, useCallback } from 'react';
import { useDashboard } from '../context/DashboardContext.jsx';
import {
  HISTORY_WINDOWS,
  METRICS,
  POLLING_INTERVALS,
} from '../constants/metrics.js';

/**
 * The control surface for the dashboard.
 *
 * Owns no state of its own — all state lives in DashboardContext. This is
 * a deliberate choice: the controller is mounted *next to* the data
 * subscribers (cards/charts), so we want changes here to propagate via
 * context rather than via prop-drilling through Dashboard.
 */
function PollingControllerBase({
  isFetching,
  onRefreshNow,
  onResetHistory,
  hasError,
}) {
  const {
    intervalMs,
    setIntervalMs,
    paused,
    togglePaused,
    selectedMetrics,
    toggleMetric,
    selectAllMetrics,
    historyWindow,
    setHistoryWindow,
    dateRange,
    setDateRange,
    clearDateRange,
  } = useDashboard();

  const handleIntervalChange = useCallback(
    (e) => setIntervalMs(Number(e.target.value)),
    [setIntervalMs],
  );

  const handleWindowChange = useCallback(
    (e) => setHistoryWindow(Number(e.target.value)),
    [setHistoryWindow],
  );

  const handleDateChange = useCallback(
    (field) => (e) => {
      const value = e.target.value ? new Date(e.target.value).getTime() : null;
      setDateRange((prev) => ({ ...prev, [field]: value }));
    },
    [setDateRange],
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={togglePaused}
          className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold shadow-sm transition ${
            paused
              ? 'bg-brand-500 text-white hover:bg-brand-600'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
          aria-pressed={!paused}
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
          {paused ? 'Resume polling' : 'Pause polling'}
        </button>

        <button
          type="button"
          onClick={onRefreshNow}
          disabled={isFetching}
          className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshIcon spinning={isFetching} />
          {isFetching ? 'Refreshing…' : 'Refresh now'}
        </button>

        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <span className="font-medium">Interval</span>
          <select
            value={intervalMs}
            onChange={handleIntervalChange}
            className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {POLLING_INTERVALS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <span className="font-medium">Window</span>
          <select
            value={historyWindow}
            onChange={handleWindowChange}
            className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {HISTORY_WINDOWS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <span className="font-medium">Date range</span>
          <input
            type="datetime-local"
            value={toDateInput(dateRange.from)}
            onChange={handleDateChange('from')}
            className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <span className="text-slate-400">→</span>
          <input
            type="datetime-local"
            value={toDateInput(dateRange.to)}
            onChange={handleDateChange('to')}
            className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm shadow-sm dark:border-slate-700 dark:bg-slate-900"
          />
          {(dateRange.from || dateRange.to) ? (
            <button
              type="button"
              onClick={clearDateRange}
              className="text-xs text-brand-600 hover:underline dark:text-brand-400"
            >
              clear
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onResetHistory}
          className="ml-auto text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          Reset history buffer
        </button>
      </div>

      <hr className="my-4 border-slate-100 dark:border-slate-800" />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Filter metrics
        </span>
        {METRICS.map((m) => {
          const active = selectedMetrics.includes(m.key);
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => toggleMetric(m.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? 'text-white shadow-sm'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
              }`}
              style={active ? { backgroundColor: m.color } : undefined}
              aria-pressed={active}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: active ? '#fff' : m.color }}
              />
              {m.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={selectAllMetrics}
          className="text-xs text-brand-600 hover:underline dark:text-brand-400"
        >
          Select all
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`h-2 w-2 rounded-full ${
              paused ? 'bg-amber-500' : hasError ? 'bg-red-500' : 'bg-emerald-500 animate-pulseDot'
            }`}
          />
          {paused
            ? 'Polling paused'
            : hasError
              ? 'Polling with errors'
              : 'Polling live'}
        </span>
        <span>Every {(intervalMs / 1000).toFixed(intervalMs < 1000 ? 1 : 0)}s</span>
      </div>
    </section>
  );
}

function toDateInput(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}`;
}

function PlayIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path d="M6.3 4.3a1 1 0 011.5-.87l8 5.7a1 1 0 010 1.74l-8 5.7A1 1 0 016.3 15.7v-11.4z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path d="M6 4a1 1 0 011 1v10a1 1 0 11-2 0V5a1 1 0 011-1zm7 0a1 1 0 011 1v10a1 1 0 11-2 0V5a1 1 0 011-1z" />
    </svg>
  );
}

function RefreshIcon({ spinning }) {
  return (
    <svg
      className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M4 10a6 6 0 0110.49-4H13a1 1 0 100 2h4a1 1 0 001-1V3a1 1 0 10-2 0v1.34A8 8 0 102 10a1 1 0 102 0z"
        clipRule="evenodd"
      />
    </svg>
  );
}

const PollingController = memo(PollingControllerBase);
PollingController.displayName = 'PollingController';
export default PollingController;
