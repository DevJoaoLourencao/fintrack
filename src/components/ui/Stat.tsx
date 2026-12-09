import { clsx } from 'clsx'
import { Children, type ReactNode } from 'react'

export interface StatProps {
  label: string
  /** Already formatted — mask it with `useMoney()` before passing it in. */
  value: string
  sub?: ReactNode
  /** Colours the value: a gain, a loss, or neither. */
  tone?: 'green' | 'red'
  /** A colour swatch before the label, for per-category cards. */
  dot?: string
  /** Replaces the value with a skeleton of the same height. */
  loading?: boolean
  /** Caveat under the value — an incomplete total, say. */
  warning?: string
  /** A meter or breakdown under the figure, for the few cells that need one. */
  children?: ReactNode
}

/**
 * The label/value cell used across every summary row.
 *
 * It had been written four times — `FinancingStats`, and the three pages for
 * financiamentos, veículos and investimentos — with identical chrome and four
 * incompatible prop names for the same idea.
 *
 * Reading order here is Apple's, and it is the reverse of the web default:
 * the **label comes first, small and secondary; the number second, large and
 * primary**. The old version bolded the number and left the label at the same
 * weight as everything else, so the eye had to hunt for which figure went
 * with which caption. Fitness, Batteries and the Wallet summaries all set the
 * caption above the figure in the secondary label.
 *
 * It no longer draws its own card. A row of cells lives inside one `Card`
 * with `StatRow`, divided by hairlines — six bordered boxes in a grid is the
 * SaaS dashboard; one island with internal rules is the native one.
 */
export function Stat({ label, value, sub, tone, dot, loading, warning, children }: StatProps) {
  return (
    <div className="min-w-0 px-4 py-3">
      <div className="flex items-center gap-1.5">
        {dot && (
          <span
            className="h-2 w-2 flex-shrink-0 rounded-full"
            style={{ backgroundColor: dot }}
          />
        )}
        <p className="truncate text-sm text-label-2">{label}</p>
      </div>

      {loading ? (
        <div className="mt-1.5 h-6 w-24 animate-pulse rounded-md bg-fill-2" />
      ) : (
        <>
          <p
            className={clsx(
              'tabular mt-0.5 truncate text-xl font-semibold',
              tone === 'green' ? 'text-success' : tone === 'red' ? 'text-danger' : 'text-foreground'
            )}
          >
            {value}
          </p>
          {warning && <p className="mt-0.5 text-xs leading-tight text-warning">{warning}</p>}
          {sub && <p className="truncate text-sm text-label-3">{sub}</p>}
          {children}
        </>
      )}
    </div>
  )
}

/**
 * The island a row of `Stat`s sits in.
 *
 * The hairlines between cells are the grid's own 1px gap showing the
 * separator colour behind it — one rule, and it stays aligned however the
 * cells wrap, which per-cell borders do not.
 *
 * The catch is the last row: five cells in a three-column grid leave a hole,
 * and the hole shows the separator colour as a solid block. So the children
 * are padded with blank cells up to a full row. The padding target is six for
 * a three-column grid because that layout is two columns on a phone, and six
 * is the first count that fills both.
 */
export function StatRow({
  children,
  columns = 3,
  className,
}: {
  children: ReactNode
  columns?: 2 | 3 | 4
  className?: string
}) {
  const cols = {
    2: 'grid-cols-2',
    3: 'grid-cols-2 sm:grid-cols-3',
    4: 'grid-cols-2 lg:grid-cols-4',
  }[columns]

  const cells = Children.toArray(children).filter(Boolean)
  const step = columns === 3 ? 6 : columns
  const missing = (step - (cells.length % step)) % step

  return (
    <div
      className={clsx(
        'grid gap-px overflow-hidden rounded-2xl bg-separator shadow-card',
        '[&>*]:bg-card',
        cols,
        className
      )}
    >
      {cells}
      {Array.from({ length: missing }, (_, i) => (
        <div key={`pad-${i}`} aria-hidden />
      ))}
    </div>
  )
}

/**
 * The dashboard's hero figure: one number given the whole width, at large
 * title size. Deliberately not a `Stat` — a hero that is just a bigger cell
 * is not a hero.
 */
export function HeroStat({
  label,
  value,
  sub,
  tone,
  loading,
}: {
  label: string
  value: string
  sub?: ReactNode
  tone?: 'green' | 'red'
  loading?: boolean
}) {
  return (
    <div className="px-1 py-1">
      <p className="text-base text-label-2">{label}</p>
      {loading ? (
        <div className="mt-2 h-10 w-56 animate-pulse rounded-lg bg-fill-2" />
      ) : (
        <p
          className={clsx(
            'tabular mt-1 font-display text-4xl font-semibold',
            tone === 'green' ? 'text-success' : tone === 'red' ? 'text-danger' : 'text-foreground'
          )}
        >
          {value}
        </p>
      )}
      {sub && <p className="mt-1 text-base text-label-3">{sub}</p>}
    </div>
  )
}
