import { clsx } from 'clsx'
import { ChevronRightIcon } from '@radix-ui/react-icons'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

/**
 * The inset grouped list — the single most characteristic structure on an
 * Apple screen, and the one this app was missing. Settings, Mail, Wallet and
 * the Fitness summary are all this component.
 *
 * Two details carry it, and both are easy to get wrong:
 *
 *  1. **The separator is inset, and it stops short of the left edge.** It
 *     starts where the row's *text* starts, not where the row starts, so a
 *     list with leading icons has its rules aligned to the labels. That is
 *     what tells the eye the icon column is a column. A full-width rule makes
 *     the same list read as a table.
 *
 *  2. **The last row has no separator.** Not a fainter one — none. The island
 *     ends at its own rounded edge.
 *
 * It is built with `:not(:last-child)` borders on the rows rather than with
 * `divide-y`, because the inset has to vary per row depending on whether that
 * row has a leading element.
 */
export function List({
  children,
  className,
  inset = false,
}: {
  children: ReactNode
  className?: string
  inset?: boolean
}) {
  return (
    <div
      role="list"
      className={clsx(
        'overflow-hidden bg-card shadow-card',
        inset ? 'rounded-none sm:rounded-2xl' : 'rounded-2xl',
        className
      )}
    >
      {children}
    </div>
  )
}

interface RowProps {
  /** An icon tile, a colour swatch, an avatar — the left column. */
  leading?: ReactNode
  title: ReactNode
  /** The line under the title. Keep it to one. */
  subtitle?: ReactNode
  /** The right-hand value. Numbers belong here, tabular and right-aligned. */
  value?: ReactNode
  /** The line under the value. */
  valueSub?: ReactNode
  /** Trailing controls — a switch, a menu button. Replaces the chevron. */
  trailing?: ReactNode
  /** Draws the disclosure chevron and makes the whole row the hit target. */
  to?: string
  onClick?: () => void
  className?: string
  children?: ReactNode
}

/**
 * A row. Everything on an Apple list is this shape: optional leading art,
 * a title with an optional second line, and a trailing value or control.
 *
 * The whole row is the hit target when it navigates, because a list row that
 * only responds on its label is the commonest tap miss there is.
 */
export function Row({
  leading,
  title,
  subtitle,
  value,
  valueSub,
  trailing,
  to,
  onClick,
  className,
  children,
}: RowProps) {
  const interactive = Boolean(to || onClick)

  const body = (
    <>
      {leading && <div className="flex flex-shrink-0 items-center">{leading}</div>}

      <div
        className={clsx(
          'flex min-w-0 flex-1 items-center gap-3 py-2.5',
          // The separator lives on the content wrapper, not on the row, which
          // is how it inherits the left inset for free.
          'border-b border-separator group-last/row:border-b-0'
        )}
      >
        <div className="min-w-0 flex-1">
          <div className="truncate text-base text-foreground">{title}</div>
          {subtitle && <div className="truncate text-sm text-label-3">{subtitle}</div>}
          {children}
        </div>

        {(value || valueSub) && (
          <div className="flex-shrink-0 text-right">
            {value && <div className="tabular text-base text-label-2">{value}</div>}
            {valueSub && <div className="tabular text-xs text-label-3">{valueSub}</div>}
          </div>
        )}

        {trailing && <div className="flex flex-shrink-0 items-center gap-1.5">{trailing}</div>}

        {interactive && !trailing && (
          <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-label-4" aria-hidden />
        )}
      </div>
    </>
  )

  const shell = clsx(
    'group/row flex w-full items-stretch gap-3 px-4 text-left',
    interactive &&
      'transition-colors duration-100 hover:bg-fill active:bg-fill-2 focus-visible:bg-fill-2 focus-visible:outline-none',
    className
  )

  if (to) {
    return (
      <Link role="listitem" to={to} className={shell}>
        {body}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button role="listitem" type="button" onClick={onClick} className={shell}>
        {body}
      </button>
    )
  }
  return (
    <div role="listitem" className={shell}>
      {body}
    </div>
  )
}

/**
 * The rounded square behind a row's icon. Apple's settings rows all use one,
 * and it is what keeps a list of mixed icons optically aligned — the tile is
 * the same size even when the glyphs inside it are not.
 */
export function RowIcon({
  children,
  color,
  className,
}: {
  children: ReactNode
  /** A literal colour, for user-chosen category and card colours. */
  color?: string
  className?: string
}) {
  return (
    <span
      className={clsx(
        'flex h-7 w-7 items-center justify-center rounded-md text-[15px]',
        !color && 'bg-primary/12 text-primary',
        className
      )}
      style={color ? { backgroundColor: color, color: '#fff' } : undefined}
    >
      {children}
    </span>
  )
}

/**
 * The caption under a grouped list. On iOS this is where the explanation of
 * what the group does goes — out of the island, in the secondary label, at
 * footnote size.
 */
export function ListFooter({ children }: { children: ReactNode }) {
  return <p className="px-4 pt-2 text-sm text-label-3">{children}</p>
}
