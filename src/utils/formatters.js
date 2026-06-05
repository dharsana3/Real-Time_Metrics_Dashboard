/**
 * Pure formatting helpers. Kept dependency-free so they can be unit tested
 * and memoized cheaply by callers.
 */

export function formatNumber(value, decimals = 0) {
  if (value == null || Number.isNaN(value)) return '—';
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatMetricValue(value, metric) {
  if (value == null || Number.isNaN(value)) return '—';
  const formatted = formatNumber(value, metric.decimals ?? 0);
  return metric.unit ? `${formatted}${metric.unit.startsWith('/') ? '' : ' '}${metric.unit}` : formatted;
}

export function formatClockTime(timestamp) {
  if (!timestamp) return '—';
  const d = new Date(timestamp);
  return d.toLocaleTimeString(undefined, { hour12: false });
}

export function formatRelative(timestamp, now = Date.now()) {
  if (!timestamp) return 'never';
  const diff = Math.max(0, now - timestamp);
  if (diff < 1000) return 'just now';
  if (diff < 60_000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  return `${Math.floor(diff / 3_600_000)}h ago`;
}

/**
 * Returns 'ok' | 'warn' | 'critical' based on threshold rules registered
 * per-metric. Used by cards, alerts and chart reference lines.
 */
export function classifyValue(value, thresholds) {
  if (value == null || !thresholds) return 'ok';
  if (value >= thresholds.critical) return 'critical';
  if (value >= thresholds.warn) return 'warn';
  return 'ok';
}

export const STATUS_STYLES = {
  ok: {
    text: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-500/10',
    ring: 'ring-emerald-200 dark:ring-emerald-500/30',
    dot: 'bg-emerald-500',
    label: 'Healthy',
  },
  warn: {
    text: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-500/10',
    ring: 'ring-amber-200 dark:ring-amber-500/30',
    dot: 'bg-amber-500',
    label: 'Warning',
  },
  critical: {
    text: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-500/10',
    ring: 'ring-red-200 dark:ring-red-500/30',
    dot: 'bg-red-500',
    label: 'Critical',
  },
};
