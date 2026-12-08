import { clsx } from 'clsx'
import type { ReactNode } from 'react'

/**
 * The page shell and its large title.
 *
 * Apple's large title is the navigation bar's title, set at 34pt bold and
 * sitting *in the content*, not in a bordered header strip. It is the first
 * thing in the scroll, flush with the content below it, and the toolbar
 * actions sit on its baseline. The old pages each drew their own `h1` at a
 * different size with a `border-b` under it, which is a web page header.
 */
export function Page({
  title,
  subtitle,
  actions,
  children,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  /** Toolbar actions, aligned to the title's baseline. */
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={clsx('mx-auto w-full max-w-5xl px-4 pb-16 pt-5 sm:px-6 sm:pt-7', className)}>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1 text-md text-label-2">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-shrink-0 items-center gap-2">{actions}</div>}
      </header>

      <div className="flex flex-col gap-6">{children}</div>
    </div>
  )
}

/**
 * The empty state. An Apple empty view is centred, quiet, and says what to do
 * rather than that there is nothing — "Nenhum lançamento ainda" with the
 * action right under it, not a grey box reading "No data".
 */
export function EmptyState({
  icon,
  title,
  message,
  action,
  className,
}: {
  icon?: ReactNode
  title: ReactNode
  message?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center gap-2 px-6 py-14 text-center',
        className
      )}
    >
      {icon && (
        <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-fill text-label-3 [&_svg]:h-5 [&_svg]:w-5">
          {icon}
        </span>
      )}
      <p className="text-lg font-semibold text-foreground">{title}</p>
      {message && <p className="max-w-[36ch] text-base text-label-3">{message}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
