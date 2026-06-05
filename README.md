# Real-Time Metrics Dashboard

A frontend-focused React project that simulates a live server-monitoring
dashboard (CPU, memory, response time, active users, error count,
throughput). It exists to teach — and serve as an interview reference for —
the topics that actually trip people up when building real-time UIs:

- `useEffect` cleanup and the `setInterval` lifecycle
- Stale closures inside intervals (and the three real fixes)
- `useRef` for non-reactive mutable state (interval IDs, latest props)
- Polling architecture with cancellation, retries, and out-of-order guards
- Chart rendering with `React.memo` and reference-stable props
- Data normalization between wire format and chart-ready shape
- Resilient UI patterns: stale data, retry, last-updated, mock fallback

The project runs out of the box with **zero backend** — if the Express
server isn't running, the API client transparently falls back to an
in-browser simulator, so you can still demo every feature.

---

## Tech stack

| Layer        | Choice                                        |
| ------------ | --------------------------------------------- |
| Build tool   | Vite                                          |
| UI           | React 18 + JavaScript + Tailwind CSS          |
| Charts       | Recharts                                      |
| Mock backend | Node + Express (optional)                     |
| State        | React hooks + a thin Context for shared knobs |

---

## Prerequisites

- **Node.js 18+** (Node 20 LTS recommended)
- **npm 9+** (ships with Node 18+)

Verify with:

```bash
node --version
npm --version
```

---

## Getting started

```bash
npm install

# Option A — frontend only (uses the in-browser simulator, zero infra)
npm run dev

# Option B — backend only (run the mock Express API on :4000)
npm run server

# Option C — frontend + mock Express backend together (recommended)
npm run start
```

- App: <http://localhost:5173>
- Mock API base: <http://localhost:4000/api>

The Vite dev server proxies `/api/*` to the Express server, so the
frontend code talks to `/api/metrics` and doesn't care whether it's
hitting the real backend or the in-browser mock.

### Production build

```bash
npm run build      # outputs to dist/
npm run preview    # serves dist/ locally to verify the build
```

`npm run preview` does **not** start the Express backend — it's a static
preview of the built frontend, so it will run against the in-browser
simulator unless you also start `npm run server` in a second terminal.

---

## Mock API endpoints

All endpoints are served by `server/server.js` on port `4000` and proxied
through Vite at `/api/*` during development.

| Method | Path                  | Returns                                                      |
| ------ | --------------------- | ------------------------------------------------------------ |
| GET    | `/api/health`         | `{ status: "ok", uptime }` — liveness check                  |
| GET    | `/api/metrics`        | Latest snapshot. Fails ~5% of the time with HTTP 500 on purpose to exercise the error/retry path. |
| GET    | `/api/metrics/history?limit=N` | Last `N` points per metric (max 120) for chart seeding. |

Quick smoke test:

```bash
curl http://localhost:4000/api/health
curl http://localhost:4000/api/metrics
curl "http://localhost:4000/api/metrics/history?limit=5"
```

---

## Project layout

```
server/
  server.js                # Express mock API, smooth random walks, ~5% 500s
src/
  api/
    metricsApi.js          # fetchLatestMetrics / fetchMetricsHistory + mock fallback
  components/
    Dashboard.jsx          # orchestrator: polling, history, slicing, layout
    PollingController.jsx  # interval / pause / filter / window / date range
    MetricCard.jsx         # KPI card with sparkline + min/avg/max
    ChartContainer.jsx     # presentational chart chrome (memoized)
    MetricsLineChart.jsx   # multi-series Recharts line chart (memo + custom eq)
    MetricsBarChart.jsx    # bar chart with down-sampling for high tick rates
    ThresholdAlerts.jsx    # warn / critical chip row
    ErrorBanner.jsx        # inline retry-able error
    LastUpdated.jsx        # auto-refreshing "Xs ago" label
    ThemeToggle.jsx        # light / dark toggle
  constants/
    metrics.js             # single source of truth for metrics + thresholds
  context/
    DashboardContext.jsx   # interval, paused, filters, window, date range
  hooks/
    usePolling.js          # the polling engine
    useLatestRef.js        # canonical stale-closure helper
    useMetricsHistory.js   # rolling buffer + seed + functional-update ingest
    useDarkMode.js         # class-based dark mode w/ localStorage
  utils/
    formatters.js          # number / time / threshold classification
    normalizers.js         # wire-format → chart-ready transforms
    mockData.js            # in-browser random walk + history
  App.jsx
  main.jsx
  index.css
```

---

## Concept cheat-sheet (the interview talking points)

### 1. `setInterval` inside `useEffect`

Two non-obvious rules:

- The effect must return a cleanup that calls `clearInterval`. Without it,
  unmount or dependency change leaks a timer that keeps firing forever.
- The effect's dependency array decides how often the timer is **rebuilt**.
  If you list `data` or `count`, every tick rebuilds the timer, which
  shifts the cadence and creates the classic _"my counter freezes / jumps
  by 2"_ bug.

The fix: keep the dependency array minimal (only the interval and the
enabled flag), and read changing values through refs. See
`src/hooks/usePolling.js` for the production-grade version.

### 2. Stale closures

A stale closure is a callback that captured an old value and never gets a
chance to see the new one. The classic offender is a `setInterval`
callback created on the first render — by the second render React has
new state, but the callback closed over the first render's snapshot.

Three real fixes, in increasing power:

| Fix                              | When to use                                   |
| -------------------------------- | --------------------------------------------- |
| Functional `setState((p) => …)`  | You only need the previous state to compute next. `useMetricsHistory.ingest` does this. |
| `useRef` + `ref.current = value` on every render | You need to read *current* props/state in long-lived callbacks. `useLatestRef` is the canonical helper. |
| Recreate the effect on dep change | The "right thing" only when the dependency is actually rare/structural. |

### 3. `useRef` for interval IDs

`usePolling` stores the `setInterval` return value in
`useRef(null)` — never in state. Reasons:

- Setting state would trigger a re-render that re-runs the effect, which
  would clear the timer it just stored.
- The interval ID is not "rendered" anywhere — there's nothing reactive
  about it. It's plumbing.

### 4. Preventing duplicate intervals

A common bug: every render kicks off a new `setInterval` and nobody
clears the old one. After 30 renders you have 30 timers firing at once.

`usePolling` defends with three things:

1. The effect's cleanup always clears the previous timer.
2. Each tick aborts the in-flight request before starting a new one.
3. A monotonic request ID drops out-of-order responses, so a slow tick
   that resolves after a fresh one can't overwrite newer state.

### 5. `React.memo` actually doing work

Memoization only helps if props are referentially stable. Two patterns
the codebase uses to make that true:

- The dashboard pre-computes `visibleLineKeys` / `visibleBarKeys` with
  `useMemo` so the chart components see the same array reference between
  ticks. `MetricsLineChart` uses a custom `areEqual` so it doesn't even
  rely on reference equality for that prop.
- `singletonKeyMemo(key)` caches `[key]` arrays in a module-level `Map`
  so per-metric mini-charts get stable singleton arrays.
- `MetricCard` takes `{ metric, value, history }` — narrow inputs that
  change only when something the card actually displays changes.

### 6. Why we still hand the chart a *new* `data` array every tick

The chart **must** re-render when data changes — that's the whole point.
Reference inequality on the `data` prop is the signal that says "yes,
re-render now". The optimisation is to make sure **other** props stay
referentially stable so the chart's diffing work is minimal.

### 7. Data normalization

Wire format: `{ t, v }[]` per metric (compact, easy to gzip).
Chart format: `[{ timestamp, cpu, memory, … }, …]` (Recharts native).

All transforms live in `src/utils/normalizers.js`. Components only ever
consume the normalized shape. That separation makes it possible to swap
the backend (WebSocket, GraphQL, SSE) without touching a single chart.

### 8. Resilient polling

- The API client falls back to an in-browser mock if the backend is
  unreachable, so the demo never blanks out.
- The Express server fails ~5% of requests on purpose to exercise the
  error path. The UI keeps the last good data on screen and shows a
  retry-able banner — never a full-page error.
- `LastUpdated` flips its dot to amber when no fresh data has arrived in
  3 × the polling interval. Stale-data UX without complaints from the
  user is a real production concern.

### 9. Polling vs WebSockets (interview answer)

Polling wins when:

- The backend is HTTP-only (most monitoring APIs).
- The "freshness" requirement is seconds, not milliseconds.
- You want trivial cancellation, retries, and back-pressure (just stop
  asking).

WebSockets win when:

- Updates are sub-second and bursty.
- You need server-pushed events the client can't predict (chat, trades).
- You're willing to pay the operational cost: connection lifecycle,
  reconnect with backoff, message ordering, presence.

This project is intentionally polling. Swapping to a WebSocket would
replace `usePolling` with a `useWebSocket` hook that exposes the same
`{ data, error, isFetching, lastUpdated }` surface — `Dashboard.jsx`
wouldn't change. That's the value of treating the polling engine as a
hook.

---

## What to play with

- Open the network tab, change the **Interval** dropdown, and confirm
  exactly one request fires per tick.
- Click **Pause polling** — the interval is torn down and no requests
  go out until you resume. Click **Refresh now** while paused — a single
  manual fetch happens without re-arming the timer.
- Stop the Express server while the app is running. The banner switches
  to mock mode but the dashboard keeps ticking.
- Open React DevTools' Profiler and watch how many cards re-render per
  tick. Toggle a single metric off in the filter row; only the affected
  cards remount, the rest stay put.

---

## Scripts

| Script             | Purpose                                                  |
| ------------------ | -------------------------------------------------------- |
| `npm install`      | Install all dependencies                                 |
| `npm run dev`      | Vite dev server only (frontend at `:5173`)               |
| `npm run server`   | Express mock backend only (`:4000`)                      |
| `npm run start`    | Both, side by side (via `concurrently`) — recommended    |
| `npm run build`    | Production build (outputs to `dist/`)                    |
| `npm run preview`  | Serve the production build locally to verify it          |

---

## Troubleshooting

- **Port 5173 or 4000 already in use** — kill the process holding it, or change
  the port: Vite via `vite.config.js` `server.port`, Express via the `PORT`
  env var (`PORT=4100 npm run server`). If you change the backend port, also
  update the proxy target in `vite.config.js`.
- **Banner says "Backend unreachable"** — that's by design. Either start
  the backend with `npm run server`, or keep using the in-browser
  simulator (everything still works).
- **Charts look empty for a second on first load** — the history endpoint
  is being seeded; you'll see data within one polling tick.
- **Windows / PowerShell** — `npm run start` uses `concurrently`, which
  works the same on PowerShell, cmd, and bash. No extra setup needed.
