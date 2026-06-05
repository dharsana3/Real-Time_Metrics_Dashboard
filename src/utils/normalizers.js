/**
 * Data normalization layer.
 *
 * The API returns a compact wire format ({ t, v }); Recharts needs a flat
 * array of points with named keys. These functions are the only place where
 * that translation happens — keep components dumb and consume normalized
 * shapes only.
 */

import { METRICS, METRIC_KEYS } from '../constants/metrics.js';

/**
 * Normalize a "latest snapshot" response from the API into the shape we
 * store in state. Defensive against missing/garbage fields so a half-broken
 * backend can't crash the UI.
 */
export function normalizeSnapshot(payload) {
  if (!payload || typeof payload !== 'object') {
    return { timestamp: Date.now(), metrics: emptyMetricsObject() };
  }

  const incoming = payload.metrics || {};
  const metrics = {};
  for (const def of METRICS) {
    const value = Number(incoming[def.key]);
    metrics[def.key] = Number.isFinite(value) ? value : null;
  }

  return {
    timestamp: Number(payload.timestamp) || Date.now(),
    metrics,
  };
}

/**
 * Normalize a "history" payload (per-metric arrays of { t, v }) into a
 * single flat array of points like:
 *   [{ timestamp, cpu, memory, ... }, ...]
 *
 * This is the shape Recharts consumes directly. We align points by
 * timestamp using the longest series as the spine so charts stay aligned
 * even when individual metrics are missing samples.
 */
export function normalizeHistory(payload) {
  const history = payload?.history || {};
  const spineKey =
    Object.keys(history).reduce(
      (best, key) => (history[key].length > (history[best]?.length || 0) ? key : best),
      METRIC_KEYS.CPU,
    ) || METRIC_KEYS.CPU;

  const spine = history[spineKey] || [];

  return spine.map((point, i) => {
    const row = { timestamp: point.t };
    for (const def of METRICS) {
      const series = history[def.key];
      const sample = series?.[i];
      row[def.key] = sample ? sample.v : null;
    }
    return row;
  });
}

/**
 * Append a fresh snapshot to an existing history series, keeping at most
 * `maxPoints` rows. Returns a *new* array — callers rely on referential
 * inequality to trigger memoized chart re-renders.
 */
export function appendSnapshotToHistory(history, snapshot, maxPoints = 120) {
  const row = { timestamp: snapshot.timestamp, ...snapshot.metrics };
  const next = history.length >= maxPoints
    ? history.slice(history.length - maxPoints + 1)
    : history.slice();
  next.push(row);
  return next;
}

/**
 * Slice a normalized history array by a relative time window (seconds).
 * Memoize the result in the component layer — this function is intentionally
 * a pure transform with no caching.
 */
export function sliceByWindow(history, windowSeconds, now = Date.now()) {
  if (!windowSeconds || !Array.isArray(history)) return history;
  const cutoff = now - windowSeconds * 1000;
  return history.filter((row) => row.timestamp >= cutoff);
}

/**
 * Slice a normalized history array by an absolute date range. Either bound
 * can be null to mean "open ended on that side".
 */
export function sliceByDateRange(history, { from, to }) {
  if (!Array.isArray(history)) return [];
  if (!from && !to) return history;
  return history.filter((row) => {
    if (from && row.timestamp < from) return false;
    if (to && row.timestamp > to) return false;
    return true;
  });
}

/**
 * Compute aggregate stats (min/max/avg/last) over a normalized series for a
 * single metric. Used by MetricCard to show context next to the live value.
 */
export function aggregateSeries(history, key) {
  if (!history?.length) return { min: null, max: null, avg: null, last: null };
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let count = 0;
  let last = null;
  for (const row of history) {
    const v = row[key];
    if (v == null || Number.isNaN(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
    count += 1;
    last = v;
  }
  if (!count) return { min: null, max: null, avg: null, last: null };
  return { min, max, avg: sum / count, last };
}

function emptyMetricsObject() {
  const obj = {};
  for (const def of METRICS) obj[def.key] = null;
  return obj;
}
