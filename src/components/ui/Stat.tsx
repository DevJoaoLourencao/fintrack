import { clsx } from 'clsx'

export interface StatProps {
  label: string
  /** Already formatted — mask it with `useMoney()` before passing it in. */
  value: string
  sub?: string
  /** Colours the value: a gain, a loss, or neither. */
  tone?: 'green' | 'red'
  /** A colour swatch before the label, for per-category cards. */
  dot?: string
  /** Replaces the value with a skeleton of the same height. */
  loading?: boolean
  /** Caveat under the value — an incomplete total, say. */
  warning?: string
}

/**
 * The label/value/sub card used across the summary rows.
 *
 * It had been written four times — `FinancingStats`, and the three pages for
 * financiamentos, veículos and investimentos — with identical chrome and four
 * incompatible prop names for the same idea (`tone`, `highlight`, `highlight`
 * with an extra `'none'`, and a `value: number` that masked internally). The
 * duplication was invisible until a padding changed in one of them.
 *
 * Deliberately not the dashboard's hero tile (`SummaryCards`): that one has a
 * different card — `rounded-2xl`, a left accent bar, a larger value — and
 * folding it in here would mean one component rendering two designs.
 */
export function Stat({ label, value, sub, tone, dot, loading, warning }: StatProps) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <div className="flex items-center gap-1.5">
        {dot && (
          <span
            className="h-2 w-2 flex-shrink-0 rounded-full"
            style={{ backgroundColor: dot }}
          />
        )}
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>

      {loading ? (
        <div className="mt-1 h-6 w-24 animate-pulse rounded bg-muted" />
      ) : (
        <>
          <p
            className={clsx(
              'mt-1 text-lg font-bold tabular-nums',
              tone === 'green' ? 'text-green-500' : tone === 'red' ? 'text-red-500' : 'text-foreground'
            )}
          >
            {value}
          </p>
          {warning && (
            <p className="mt-0.5 text-[11px] leading-tight text-yellow-600 dark:text-yellow-400">
              {warning}
            </p>
          )}
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </>
      )}
    </div>
  )
}
