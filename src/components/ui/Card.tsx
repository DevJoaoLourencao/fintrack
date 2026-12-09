import { clsx } from 'clsx'
import type { ReactNode } from 'react'

/**
 * The grouped-content island.
 *
 * Three things make it read as a native group rather than as a web card:
 * the surface is a step lighter than the page instead of being outlined, the
 * shadow is almost nothing, and the header is *outside* it — see `Section`.
 * A heading inside a bordered box is the SaaS-card idiom; a heading sitting
 * above an unlabelled island is the grouped-table idiom, and the second is
 * what we are after.
 */
export function Card({
  children,
  className,
  padded = true,
  inset = false,
}: {
  children: ReactNode
  className?: string
  /** Off for a card whose children are rows that must reach the edges. */
  padded?: boolean
  /** Squares the corners below `sm`, the way a full-bleed group does on iOS. */
  inset?: boolean
}) {
  return (
    <div
      className={clsx(
        'bg-card text-card-foreground shadow-card',
        inset ? 'rounded-none sm:rounded-2xl' : 'rounded-2xl',
        padded && 'p-4 sm:p-5',
        className
      )}
    >
      {children}
    </div>
  )
}

/**
 * A titled region of a page: the header sits on the page background, the
 * content island below it. The optional action goes in the header rather
 * than inside the island, which is where a toolbar button lives on macOS.
 */
export function Section({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={clsx('flex flex-col gap-2.5', className)}>
      {(title || action) && (
        <header className="flex min-h-7 items-end justify-between gap-3 px-1">
          <div className="min-w-0">
            {title && (
              <h2 className="truncate text-lg font-semibold text-foreground">{title}</h2>
            )}
            {description && (
              <p className="mt-0.5 text-sm text-label-2">{description}</p>
            )}
          </div>
          {action && <div className="flex flex-shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      {children}
    </section>
  )
}
