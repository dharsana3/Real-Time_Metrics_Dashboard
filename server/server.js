/**
 * Mock backend for the Real-Time Metrics Dashboard.
 *
 * Simulates a server-monitoring API:
 *   - GET /api/metrics          -> latest snapshot of all metrics
 *   - GET /api/metrics/history  -> last N points per metric
 *   - GET /api/health           -> liveness check
 *
 * The numbers drift smoothly so the frontend charts look realistic, with
 * occasional spikes and random 500s so we can exercise the error handling
 * and retry logic on the React side.
 */

import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

const HISTORY_SIZE = 120; // ~2 minutes of data at 1s resolution

const state = {
  cpu: 35,
  memory: 55,
  responseTime: 180,
  activeUsers: 420,
  errors: 2,
  throughput: 1200,
};

const history = {
  cpu: [],
  memory: [],
  responseTime: [],
  activeUsers: [],
  errors: [],
  throughput: [],
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function drift(current, { step, min, max, spikeChance = 0.04, spikeMagnitude = 25 }) {
  const delta = (Math.random() - 0.5) * step * 2;
  let next = current + delta;
  if (Math.random() < spikeChance) {
    next += (Math.random() - 0.3) * spikeMagnitude;
  }
  return clamp(next, min, max);
}

function tick() {
  state.cpu = drift(state.cpu, { step: 3, min: 5, max: 99, spikeMagnitude: 30 });
  state.memory = drift(state.memory, { step: 1.5, min: 20, max: 95 });
  state.responseTime = drift(state.responseTime, {
    step: 12,
    min: 60,
    max: 1500,
    spikeChance: 0.06,
    spikeMagnitude: 350,
  });
  state.activeUsers = drift(state.activeUsers, { step: 18, min: 50, max: 5000 });
  state.errors = clamp(
    Math.round(drift(state.errors, { step: 1.2, min: 0, max: 60, spikeMagnitude: 12 })),
    0,
    60,
  );
  state.throughput = drift(state.throughput, { step: 60, min: 100, max: 6000 });

  const timestamp = Date.now();

  for (const key of Object.keys(history)) {
    history[key].push({ t: timestamp, v: Number(state[key].toFixed(2)) });
    if (history[key].length > HISTORY_SIZE) history[key].shift();
  }
}

// Pre-seed some history so charts aren't empty on first load.
for (let i = 0; i < HISTORY_SIZE; i += 1) tick();

setInterval(tick, 1000);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.get('/api/metrics', (_req, res) => {
  // ~5% of requests fail to exercise the retry / error banner paths.
  if (Math.random() < 0.05) {
    return res.status(500).json({ error: 'Simulated upstream failure' });
  }

  res.json({
    timestamp: Date.now(),
    metrics: {
      cpu: Number(state.cpu.toFixed(2)),
      memory: Number(state.memory.toFixed(2)),
      responseTime: Number(state.responseTime.toFixed(2)),
      activeUsers: Math.round(state.activeUsers),
      errors: state.errors,
      throughput: Number(state.throughput.toFixed(2)),
    },
  });
});

app.get('/api/metrics/history', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || HISTORY_SIZE, HISTORY_SIZE);
  const sliced = {};
  for (const key of Object.keys(history)) {
    sliced[key] = history[key].slice(-limit);
  }
  res.json({ timestamp: Date.now(), history: sliced });
});

app.listen(PORT, () => {
  console.log(`[mock-api] listening on http://localhost:${PORT}`);
});
