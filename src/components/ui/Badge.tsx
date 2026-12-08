import { clsx } from 'clsx'
import type { ReactNode } from 'react'

/**
 * The status chip. Six tones, no more — a chip whose colour is chosen per
 * call site ends up as eleven slightly different greens, which is what this
 * app had.
 *
 * Every tone is the same recipe: the colour at full strength for the text, a
 * 12% wash of the same colour behind it. Apple never fills a small chip with
 * a saturated colour and puts white on it; that treatment is reserved for
 * notification counts, which is what `Count` below is for.
 */
type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'muted'

const tones: Record<Tone, string> = {
  neutral: 'bg-fill-2 text-label-2',
  accent: 'bg-primary/12 text-primary',
  success: 'bg-success/14 text-success',
  warning: 'bg-warning/16 text-warning',
  danger: 'bg-danger/12 text-danger',
  muted: 'bg-fill text-label-3',
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: Tone
  className?: string
}) {
  return (
    <span
      className={clsx(
        'inline-flex flex-shrink-0 items-center gap-1 rounded-sm px-1.5 py-0.5',
        'text-xs font-medium leading-tight',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  )
}

/** The filled count badge — a notification number, not a label. */
export function Count({ children, tone = 'danger' }: { children: ReactNode; tone?: 'danger' | 'accent' }) {
  return (
    <span
      className={clsx(
        'tabular inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-2xs font-semibold',
        tone === 'danger' ? 'bg-danger text-danger-foreground' : 'bg-primary text-primary-foreground'
      )}
    >
      {children}
    </span>
  )
}
