import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMetricsHistory } from '../api/metricsApi.js';
import { appendSnapshotToHistory, normalizeHistory, normalizeSnapshot } from '../utils/normalizers.js';

const DEFAULT_MAX_POINTS = 300;

/**
 * Holds a rolling buffer of normalized metric snapshots over time.
 *
 * - Seeds itself once from /api/metrics/history so charts aren't empty.
 * - Exposes `ingest(snapshotPayload)` which the polling layer calls every
 *   tick. The functional setState form (h => append(h, ...)) is critical:
 *   it guarantees we always append to the *current* buffer, not the one
 *   captured at the time the callback was created. This is the textbook
 *   fix for "my interval keeps overwriting state with old values".
 *
 * - Exposes `reset()` to clear the buffer (used when switching date ranges
 *   or when the user explicitly clears history).
 */
export default function useMetricsHistory({ maxPoints = DEFAULT_MAX_POINTS, seed = true } = {}) {
  const [history, setHistory] = useState([]);
  const [isSeeding, setIsSeeding] = useState(seed);
  const [seedError, setSeedError] = useState(null);

  // Keep the latest maxPoints in a ref so ingest() doesn't need to depend
  // on it (which would otherwise cause the polling hook to re-arm every
  // time the user changed the history window).
  const maxPointsRef = useRef(maxPoints);
  useEffect(() => {
    maxPointsRef.current = maxPoints;
  }, [maxPoints]);

  const ingest = useCallback((rawPayload) => {
    const snapshot = normalizeSnapshot(rawPayload);
    setHistory((prev) => appendSnapshotToHistory(prev, snapshot, maxPointsRef.current));
  }, []);

  const reset = useCallback(() => {
    setHistory([]);
  }, []);

  useEffect(() => {
    if (!seed) {
      setIsSeeding(false);
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    setIsSeeding(true);
    setSeedError(null);

    fetchMetricsHistory({ signal: controller.signal, limit: maxPointsRef.current })
      .then((payload) => {
        if (cancelled) return;
        const rows = normalizeHistory(payload);
        // Trim again on the client side — backend may return more than we
        // want to keep in memory.
        const trimmed = rows.length > maxPointsRef.current
          ? rows.slice(rows.length - maxPointsRef.current)
          : rows;
        setHistory(trimmed);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || cancelled) return;
        setSeedError(err);
      })
      .finally(() => {
        if (!cancelled) setIsSeeding(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // Only seed once on mount. Subsequent maxPoints changes just trim on
    // append; we don't re-fetch the server history every time the user
    // moves the slider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { history, ingest, reset, isSeeding, seedError };
}
