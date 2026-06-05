import { memo } from 'react';

/**
 * Pure presentational wrapper around any chart. Centralizes the card chrome
 * (title, subtitle, slot for right-aligned controls, fixed aspect ratio)
 * so individual chart components only worry about Recharts internals.
 *
 * React.memo because charts re-render often and the chrome never changes
 * unless one of these props actually changes.
 */
function ChartContainerBase({ title, subtitle, right, children, height = 280 }) {
  return (
    <section
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      aria-label={title}
    >
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{subtitle}</p>
          ) : null}
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </header>
      <div style={{ width: '100%', height }}>{children}</div>
    </section>
  );
}

const ChartContainer = memo(ChartContainerBase);
ChartContainer.displayName = 'ChartContainer';
export default ChartContainer;
