import { memo, useEffect, useState } from 'react';
import { formatClockTime, formatRelative } from '../utils/formatters.js';

/**
 * Displays "Last updated 3s ago" and refreshes the relative label once a
 * second using its own tiny interval.
 *
 * This is a textbook stale-closure example in miniature: the interval is
 * set up *once*, and we drive the re-render with a counter rather than
 * letting `timestamp` be captured inside the callback. (We could also use
 * a useLatestRef here, but a counter keeps the demo dead simple.)
 */
function LastUpdatedBase({ timestamp, isFetching, isStale }) {
  const [, setNow] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const relative = formatRelative(timestamp);
  const absolute = formatClockTime(timestamp);

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <span
        aria-hidden
        className={`h-2 w-2 rounded-full ${
          isFetching
            ? 'bg-brand-500 animate-pulseDot'
            : isStale
              ? 'bg-amber-500'
              : 'bg-emerald-500'
        }`}
      />
      <span>
        {timestamp ? (
          <>
            Last updated <span className="font-semibold text-slate-700 dark:text-slate-200">{relative}</span>
            <span className="text-slate-400 dark:text-slate-500"> · {absolute}</span>
          </>
        ) : (
          'Waiting for first update…'
        )}
      </span>
    </div>
  );
}

const LastUpdated = memo(LastUpdatedBase);
LastUpdated.displayName = 'LastUpdated';
export default LastUpdated;
