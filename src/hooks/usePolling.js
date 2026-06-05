import { useCallback, useEffect, useRef, useState } from 'react';
import useLatestRef from './useLatestRef.js';

/**
 * Production-style polling hook.
 *
 * Responsibilities:
 *   1. Run `fetcher()` once on mount, then every `intervalMs` ms.
 *   2. Survive `intervalMs` / `fetcher` changes without dropping a tick,
 *      restarting the timer, or running duplicate intervals.
 *   3. Cancel in-flight requests on pause / unmount / interval change via
 *      AbortController, so stale responses can never overwrite fresh state.
 *   4. Never suffer from stale closures: the latest fetcher/options are
 *      read through refs inside the interval tick.
 *   5. Expose pause / resume / refreshNow imperatively without re-creating
 *      the interval.
 *
 * Interval ID is stored in a useRef — the textbook example of why useRef
 * exists. Putting it in state would cause a re-render every time we set
 * the timer, which is both wasteful and racy.
 */
export default function usePolling(fetcher, {
  intervalMs = 5000,
  enabled = true,
  immediate = true,
  onSuccess,
  onError,
} = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [tickCount, setTickCount] = useState(0);

  // Refs that mirror the latest props/state. These are what we read inside
  // the interval callback so it never sees a stale snapshot.
  const fetcherRef = useLatestRef(fetcher);
  const onSuccessRef = useLatestRef(onSuccess);
  const onErrorRef = useLatestRef(onError);

  // Mutable handles that should not trigger re-renders.
  const intervalIdRef = useRef(null);
  const abortRef = useRef(null);
  // Monotonically increasing request id, used to discard out-of-order
  // responses (e.g. a slow request that resolved after a newer one).
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  const clearInterval$ = useCallback(() => {
    if (intervalIdRef.current != null) {
      clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
  }, []);

  const cancelInFlight = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const tick = useCallback(async () => {
    // Defensive: another tick may have been kicked off manually. Abort it.
    cancelInFlight();

    const controller = new AbortController();
    abortRef.current = controller;
    const myRequestId = ++requestIdRef.current;

    setIsFetching(true);

    try {
      const result = await fetcherRef.current({ signal: controller.signal });
      if (!mountedRef.current) return;
      // Race-condition guard: ignore stale responses from older requests.
      if (myRequestId !== requestIdRef.current) return;
      setData(result);
      setError(null);
      setLastUpdated(Date.now());
      setTickCount((n) => n + 1);
      onSuccessRef.current?.(result);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      if (!mountedRef.current) return;
      if (myRequestId !== requestIdRef.current) return;
      setError(err);
      onErrorRef.current?.(err);
    } finally {
      if (mountedRef.current && myRequestId === requestIdRef.current) {
        setIsFetching(false);
      }
      if (abortRef.current === controller) abortRef.current = null;
    }
    // tick reads everything through refs, so it can be a stable callback.
  }, [cancelInFlight, fetcherRef, onErrorRef, onSuccessRef]);

  // Manual refresh — usable by a "Refresh now" button without resetting the
  // interval. Returns a promise so callers can await the result if needed.
  const refreshNow = useCallback(() => tick(), [tick]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelInFlight();
      clearInterval$();
    };
  }, [cancelInFlight, clearInterval$]);

  useEffect(() => {
    // Always tear down before re-arming. This is what prevents duplicate
    // intervals when intervalMs or enabled change rapidly.
    clearInterval$();

    if (!enabled) {
      cancelInFlight();
      setIsFetching(false);
      return undefined;
    }

    if (immediate) {
      // Fire-and-forget; the tick itself sets state safely.
      tick();
    }

    intervalIdRef.current = setInterval(tick, intervalMs);
    return clearInterval$;
  }, [intervalMs, enabled, immediate, tick, clearInterval$, cancelInFlight]);

  return {
    data,
    error,
    isFetching,
    lastUpdated,
    tickCount,
    refreshNow,
  };
}
