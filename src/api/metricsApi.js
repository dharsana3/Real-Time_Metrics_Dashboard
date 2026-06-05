/**
 * API client for the metrics backend.
 *
 * Falls back to the in-browser mock generator if the real backend can't be
 * reached. We detect that lazily: first request to the network, and if it
 * fails or times out, switch to mock mode for the rest of the session.
 *
 * The client supports cancellation through AbortController, which the
 * polling hook uses to drop stale in-flight requests when the user pauses,
 * unmounts, or changes the interval.
 */

import { generateHistory, generateSnapshot } from '../utils/mockData.js';

const BASE_URL = '/api';
const REQUEST_TIMEOUT = 4000;

let mockModeReason = null;

export function isMockMode() {
  return mockModeReason !== null;
}

export function getMockModeReason() {
  return mockModeReason;
}

function activateMockMode(reason) {
  if (!mockModeReason) {
    mockModeReason = reason;
    if (typeof console !== 'undefined') {
      console.info(`[metricsApi] switching to mock mode: ${reason}`);
    }
  }
}

async function fetchJson(path, { signal } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(new Error('timeout')), REQUEST_TIMEOUT);

  // If the caller passed their own signal, forward its aborts.
  const onAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    const res = await fetch(`${BASE_URL}${path}`, { signal: controller.signal });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}${text ? `: ${text}` : ''}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

export async function fetchLatestMetrics({ signal } = {}) {
  if (isMockMode()) return generateSnapshot();

  try {
    return await fetchJson('/metrics', { signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    // Real HTTP errors (500s from our mock backend) should bubble up so the
    // UI can surface them. Only network-level "backend unreachable" errors
    // flip us into mock mode.
    if (err?.message?.startsWith('HTTP ')) throw err;
    activateMockMode(err?.message || 'network error');
    return generateSnapshot();
  }
}

export async function fetchMetricsHistory({ signal, limit } = {}) {
  if (isMockMode()) return generateHistory(limit);

  try {
    const qs = limit ? `?limit=${limit}` : '';
    return await fetchJson(`/metrics/history${qs}`, { signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    if (err?.message?.startsWith('HTTP ')) throw err;
    activateMockMode(err?.message || 'network error');
    return generateHistory(limit);
  }
}
