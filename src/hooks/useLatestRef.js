import { useEffect, useRef } from 'react';

/**
 * Keeps a ref pinned to the most recent value of `value`.
 *
 * Why this exists:
 *   setInterval / setTimeout callbacks created inside useEffect close over
 *   whatever state they saw on the render where the effect ran. If you
 *   re-create the interval on every render to "fix" that, you reset the
 *   timer and never tick. Instead, create the interval once, read state
 *   through `ref.current` inside the callback, and use this hook to keep
 *   the ref fresh after every render.
 *
 * This is the canonical "stale closure" interview answer in 10 lines.
 */
export default function useLatestRef(value) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
