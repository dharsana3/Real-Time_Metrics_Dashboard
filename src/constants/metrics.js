/**
 * Central registry for every metric the dashboard knows about.
 *
 * Keeping this in one place means components, normalizers and the threshold
 * engine all agree on:
 *   - the display label
 *   - the unit shown next to the number
 *   - the colour used in charts and cards
 *   - the warn/critical thresholds used by ThresholdAlerts
 *
 * Adding a new metric is a one-line change here.
 */

export const METRIC_KEYS = {
  CPU: 'cpu',
  MEMORY: 'memory',
  RESPONSE_TIME: 'responseTime',
  ACTIVE_USERS: 'activeUsers',
  ERRORS: 'errors',
  THROUGHPUT: 'throughput',
};

export const METRICS = [
  {
    key: METRIC_KEYS.CPU,
    label: 'CPU Usage',
    unit: '%',
    color: '#0ea5e9',
    description: 'Average CPU utilization across the fleet.',
    thresholds: { warn: 70, critical: 90 },
    chartType: 'line',
    decimals: 1,
  },
  {
    key: METRIC_KEYS.MEMORY,
    label: 'Memory Usage',
    unit: '%',
    color: '#8b5cf6',
    description: 'Heap + RSS memory in use.',
    thresholds: { warn: 75, critical: 90 },
    chartType: 'line',
    decimals: 1,
  },
  {
    key: METRIC_KEYS.RESPONSE_TIME,
    label: 'API Response Time',
    unit: 'ms',
    color: '#f59e0b',
    description: 'p95 response time across requests.',
    thresholds: { warn: 500, critical: 1000 },
    chartType: 'line',
    decimals: 0,
  },
  {
    key: METRIC_KEYS.ACTIVE_USERS,
    label: 'Active Users',
    unit: '',
    color: '#10b981',
    description: 'Concurrent connected sessions.',
    thresholds: { warn: 3000, critical: 4500 },
    chartType: 'bar',
    decimals: 0,
  },
  {
    key: METRIC_KEYS.ERRORS,
    label: 'Error Count',
    unit: '/min',
    color: '#ef4444',
    description: 'Errors logged over the last minute.',
    thresholds: { warn: 10, critical: 25 },
    chartType: 'bar',
    decimals: 0,
  },
  {
    key: METRIC_KEYS.THROUGHPUT,
    label: 'Request Throughput',
    unit: 'rpm',
    color: '#06b6d4',
    description: 'Requests handled per minute.',
    thresholds: { warn: 4000, critical: 5500 },
    chartType: 'line',
    decimals: 0,
  },
];

export const METRICS_BY_KEY = METRICS.reduce((acc, m) => {
  acc[m.key] = m;
  return acc;
}, {});

export const POLLING_INTERVALS = [
  { value: 1000, label: '1s' },
  { value: 2000, label: '2s' },
  { value: 5000, label: '5s' },
  { value: 10000, label: '10s' },
  { value: 30000, label: '30s' },
];

export const HISTORY_WINDOWS = [
  { value: 30, label: 'Last 30s' },
  { value: 60, label: 'Last 1m' },
  { value: 120, label: 'Last 2m' },
  { value: 300, label: 'Last 5m' },
];
