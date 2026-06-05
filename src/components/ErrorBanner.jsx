import { memo } from 'react';

/**
 * Inline error banner with a retry button. Designed to sit at the top of
 * the dashboard so users always see *both* the error and the last good
 * data — we never blank out the screen on failure.
 */
function ErrorBannerBase({ error, onRetry, isRetrying }) {
  if (!error) return null;

  const message = typeof error === 'string' ? error : error?.message || 'Unknown error';

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-sm animate-slideIn dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300"
    >
      <svg className="mt-0.5 h-5 w-5 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-11.25a.75.75 0 00-1.5 0v4.5a.75.75 0 001.5 0v-4.5zM10 15a1 1 0 100-2 1 1 0 000 2z"
          clipRule="evenodd"
        />
      </svg>
      <div className="flex-1">
        <p className="font-semibold">Failed to fetch metrics</p>
        <p className="mt-0.5 text-xs text-red-600 dark:text-red-400">{message}</p>
        <p className="mt-1 text-[11px] text-red-500/80 dark:text-red-400/80">
          Showing the most recent successful data. Polling will keep retrying automatically.
        </p>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className="self-start rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 shadow-sm transition hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-red-950 dark:text-red-300 dark:hover:bg-red-900"
        >
          {isRetrying ? 'Retrying…' : 'Retry now'}
        </button>
      ) : null}
    </div>
  );
}

const ErrorBanner = memo(ErrorBannerBase);
ErrorBanner.displayName = 'ErrorBanner';
export default ErrorBanner;
