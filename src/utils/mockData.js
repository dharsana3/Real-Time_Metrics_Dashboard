/**
 * Frontend fallback simulator.
 *
 * If the Express backend isn't running, the app still works: the API client
 * delegates to this generator so the polling / charting / normalization
 * pipeline can be demonstrated end-to-end with zero infra.
 *
 * The state is kept in module-level variables so successive calls produce
 * a smooth random walk instead of independent uniform samples.
 */

import { METRICS } from '../constants/metrics.js';

const state = {
  cpu: 32,
  memory: 58,
  responseTime: 200,
  activeUsers: 480,
  errors: 1,
  throughput: 1400,
};

const ranges = {
  cpu: { step: 3, min: 5, max: 99, spike: 30 },
  memory: { step: 1.5, min: 20, max: 95, spike: 8 },
  responseTime: { step: 12, min: 60, max: 1500, spike: 350 },
  activeUsers: { step: 22, min: 50, max: 5000, spike: 200 },
  errors: { step: 1.2, min: 0, max: 60, spike: 12 },
  throughput: { step: 70, min: 100, max: 6000, spike: 500 },
};

const history = METRICS.reduce((acc, m) => {
  acc[m.key] = [];
  return acc;
}, {});

const HISTORY_SIZE = 120;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function drift(key) {
  const r = ranges[key];
  let next = state[key] + (Math.random() - 0.5) * r.step * 2;
  if (Math.random() < 0.05) next += (Math.random() - 0.3) * r.spike;
  next = clamp(next, r.min, r.max);
  state[key] = next;
  return next;
}

function tick() {
  const timestamp = Date.now();
  for (const m of METRICS) {
    const v = drift(m.key);
    const value = m.key === 'errors' || m.key === 'activeUsers' ? Math.round(v) : Number(v.toFixed(2));
    history[m.key].push({ t: timestamp, v: value });
    if (history[m.key].length > HISTORY_SIZE) history[m.key].shift();
  }
}

// Pre-seed so the first chart isn't empty.
for (let i = 0; i < HISTORY_SIZE; i += 1) tick();

export function generateSnapshot({ failureRate = 0.05 } = {}) {
  if (Math.random() < failureRate) {
    throw new Error('Simulated mock failure');
  }
  tick();
  const metrics = {};
  for (const m of METRICS) {
    const last = history[m.key][history[m.key].length - 1];
    metrics[m.key] = last.v;
  }
  return { timestamp: Date.now(), metrics };
}

export function generateHistory(limit = HISTORY_SIZE) {
  const out = {};
  for (const m of METRICS) {
    out[m.key] = history[m.key].slice(-limit);
  }
  return { timestamp: Date.now(), history: out };
}
